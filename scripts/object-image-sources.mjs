import { gunzipSync, createInflateRaw } from 'node:zlib';
import { Readable } from 'node:stream';

export const norm = text => text.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/['’]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const slug = text => norm(text).replaceAll(' ','-');
export const href = title => encodeURIComponent(title.replaceAll(' ','_'));
export const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
export async function fetchText(url, asJson=false) {
 for(let retry=0;retry<2;retry++){
   try {
    const r=await fetch(url,{signal:AbortSignal.timeout(9500),headers:{'User-Agent':'GameNightTriviaResearch/1.0 (quiz image provenance and credits; local build)'}});
    if(r.ok)return asJson?await r.json():await r.text();
    if(![429,502,503].includes(r.status))return;
   } catch{}
   await sleep(350+retry*750);
 }
}
export async function pool(rows, concurrency, fn){
 let i=0;
 const out=[];
 await Promise.all(Array.from({length:concurrency},async()=>{
   while(i<rows.length){const j=i++; try{out[j]=await fn(rows[j],j)}catch(e){console.log('SKIP',rows[j][0],e.message);}}
 }));
 return out.filter(Boolean).flat();
}
export const strip = x => (x??'').replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;|&rsquo;/g,"'").replace(/&#160;|&nbsp;|&#8201;/g,' ').replace(/\s+/g,' ').trim();
export const cc = 'https://creativecommons.org/';
export async function ping(url,type){
 try{
  const r=await fetch(url,{signal:AbortSignal.timeout(9000),headers:{Range:'bytes=0-1535'}});
  const okay=r.ok&&r.headers.get('content-type')?.startsWith(type+'/');
  await r.body?.cancel();
  return okay;
 }catch{return false;}
}
export function licensed(license){
 const m=license.match(/^CC (BY(?:-SA)?) (\d\.\d)$/i);
 if(m)return cc+'licenses/'+m[1].toLowerCase()+'/'+m[2]+'/';
 if(/^cc0(?: 1.0)?$/i.test(license))return cc+'publicdomain/zero/1.0/';
 if(/^(?:public domain|PDM)$/i.test(license))return cc+'publicdomain/mark/1.0/';
}
const chunk=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,idx)=>a.slice(idx*n,(idx+1)*n));
async function api(host,options){
 const params=new URLSearchParams({action:'query',format:'json',formatversion:'2',redirects:'1',...options});
 return (await fetchText('https://'+host+'/w/api.php?'+params,true))?.query;
}
function aliases(q) {return new Map([...(q.normalized??[]),...(q.redirects??[])].map(x=>[x.from,x.to]));}
function deref(m,x){for(let i=0;i<5&&m.has(x);i++)x=m.get(x);return x;}
export async function batchWiki(titles){
 const files=new Map();
 const groups=chunk([...new Set(titles)],23);
 await pool(groups,2,async group=>{
   const q=await api('en.wikipedia.org',{prop:'pageimages',piprop:'name',pilicense:'free',titles:group.join('|')});
   if(!q){console.log('Wiki article batch missed',group.length);return;}
   const m=aliases(q),pages=new Map(q.pages.map(p=>[p.title,p.pageimage]));
   for(const t of group){const image=pages.get(deref(m,t));if(image)files.set(t,image);}
 });
 const images=new Map();
 await pool(chunk([...new Set(files.values())],12),2,async group=>{
   const q=await api('commons.wikimedia.org',{prop:'imageinfo',iiprop:'url|extmetadata|mime',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl|ObjectName',iiurlwidth:'550',titles:group.map(f=>'File:'+f).join('|')});
   if(!q){console.log('Commons file batch missed',group.length);return;}
   const m=aliases(q),pages=new Map(q.pages.map(p=>[p.title,p.imageinfo?.[0]]));
   for(const f of group){
     const item=pages.get(deref(m,'File:'+f));
     if(!item||!/^image\/(jpeg|png|webp|svg|gif)/.test(item.mime))continue;
     const l=strip(item.extmetadata?.LicenseShortName?.value), licenseUrl=licensed(l);
     if(!licenseUrl)continue;
     const author=strip(item.extmetadata?.Artist?.value);
     if(/^CC BY/i.test(l)&&(!author||author.length>220||/unknown/i.test(author)))continue;
     const url=new URL(item.thumburl??item.url); url.search='';
     images.set(f,{url:url.href,credit:[author&&author.length<=220?author:null,'Wikimedia Commons',l].filter(Boolean).join(' · '),sourceUrl:item.descriptionurl,licenseUrl});
   }
 });
 return new Map([...files].filter(([,f])=>images.has(f)).map(([k,f])=>[k,images.get(f)]));
}
export async function wikiPage(title){
 const doc=await fetchText('https://en.wikipedia.org/wiki/'+href(title));
 const match=doc?.match(/<meta property="og:image" content="([^"]+)"/);
 if(!match)return;
 const url=new URL(strip(match[1]));
 url.search='';
 const file=url.pathname.match(/\/wikipedia\/commons\/(?:thumb\/)?[a-f\d]\/[a-f\d]{2}\/([^/]+)(?:\/|$)/i)?.[1];
 if(!file||!/\.(?:jpe?g|png|webp|gif|svg)$/i.test(file))return;
 const sourceUrl='https://commons.wikimedia.org/wiki/File:'+file;
 const image=await fetchText(sourceUrl);
 if(!image)return;
 const licenses=[...image.matchAll(/class="licensetpl(?:&#95;|_)short"[^>]*>([\s\S]*?)<\/span>/gi)].map(x=>strip(x[1]));
 const license=licenses.find(l=>/^CC BY \d/i.test(l))??licenses.find(l=>/^CC BY-SA \d/i.test(l))??licenses.find(l=>licensed(l));
 if(!license)return;
 const position=image.search(/id="fileinfotpl(?:&#95;|_)aut"/i);
 const extra=position>=0?image.slice(position,position+7400).replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi,''):'';
 let author=strip(extra.match(/<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/i)?.[1]);
 author=author.split(/(?:Alternative names|Description|This file is|Original uploader|Date of birth|Authority file)/i)[0].trim();
 if(/^CC BY/i.test(license)&&(!author||author.length>180||/unknown|not provided|^author$/i.test(author)))return;
 return {url:url.href,credit:[author&&author.length<180?author:null,'Wikimedia Commons',license].filter(Boolean).join(' · '),sourceUrl,licenseUrl:licensed(license)};
}

const smithsonianBase='https://huggingface.co/datasets/museado/smithsonian-data/resolve/main/';
const scienceBase='https://coimages.sciencemuseumgroup.org.uk';
const scienceArchive=scienceBase+'/datasets/smg_object_records_with_CC_images_09_04_2025.json.zip';
export async function smithsonian(terms){
 const matches=new Map();
 const collections=await pool(['nmah','nasm','acm','chndm'],2,async unit=>{
  const r=await fetch(smithsonianBase+unit+'.jsonl.gz',{signal:AbortSignal.timeout(30_000)});
  if(!r.ok)return;
  const records=gunzipSync(Buffer.from(await r.arrayBuffer())).toString().trim().split('\n');
  console.log('Smithsonian',unit,records.length);
  return [{unit,records}];
 });
 for(const {records} of collections){
  for(const line of records){
   const row=JSON.parse(line).content;
   const details=row?.descriptiveNonRepeating;
   if(!details)continue;
   const img=details.online_media?.media?.find(x=>x.type==='Images'&&x.usage?.access==='CC0'&&x.idsId);
   if(!img)continue;
   const titles=[details.title?.content,...(row.freetext?.objectType??[]).map(x=>x.content),...(row.indexedStructured?.object_type??[])].filter(Boolean);
   const possible=titles.map(normalizeType);
   for(const key of new Set(possible)){
    if(!terms.has(key))continue;
    if(/photograph|poster|print|patent|advertis|trade card|illustration|document/i.test(titles[0]??''))continue;
    const score=(normalizeType(titles[0]??'')===key?4:0)+(img.thumbnail?1:0);
    if((matches.get(key)?.score??-1)>=score)continue;
    const maker=row.freetext?.name?.find(x=>/maker|manufacturer|designer/i.test(x.label))?.content;
    const url='https://ids.si.edu/ids/deliveryService?'+new URLSearchParams({id:img.idsId,max:'960'});
    matches.set(key,{score,image:{url,credit:[maker,details.data_source,'Smithsonian Open Access','CC0'].filter(Boolean).join(' · '),sourceUrl:details.guid,licenseUrl:cc+'publicdomain/zero/1.0/'}});
   }
  }
 }
 return [...matches];
}
function normalizeType(x){
  const terms=x.split(', ');
  return norm(terms.length===2?terms.reverse().join(' '):x);
}
function unzipJson(buffer){
 const footer=Buffer.from([0x50,0x4b,0x05,0x06]);
 const end=buffer.lastIndexOf(footer);
 if(end<0)throw new Error('Museum archive is not a ZIP file');
 const directory=buffer.readUInt32LE(end+16);
 const entries=buffer.readUInt16LE(end+10);
 let offset=directory;
 for(let i=0;i<entries;i++){
   const size=buffer.readUInt32LE(offset+20), length=buffer.readUInt16LE(offset+28);
   const name=buffer.toString('utf8',offset+46,offset+46+length);
   if(name.endsWith('.json')&&!name.startsWith('__MACOSX/')){
     const local=buffer.readUInt32LE(offset+42);
     const start=local+30+buffer.readUInt16LE(local+26)+buffer.readUInt16LE(local+28);
     const stream=Readable.from([buffer.subarray(start,start+size)]);
     const method=buffer.readUInt16LE(offset+10);
     if(method===0)return stream.setEncoding('utf8');
     if(method===8)return stream.pipe(createInflateRaw()).setEncoding('utf8');
     throw new Error('Unsupported museum ZIP compression method');
   }
   offset+=46+length+buffer.readUInt16LE(offset+30)+buffer.readUInt16LE(offset+32);
 }
 throw new Error('Museum archive is missing its JSON catalog');
}
async function* readObjects(stream){
 let depth=0, quoted=false, escaped=false, partial='';
 for await(const text of stream){
   let start=depth?0:-1;
   for(let i=0;i<text.length;i++){
     const char=text[i];
     if(quoted){
       if(escaped)escaped=false;
       else if(char==='\\')escaped=true;
       else if(char==='"')quoted=false;
     } else if(char==='"')quoted=true;
     else if(char==='{'){if(!depth)start=i;depth++;}
     else if(char==='}'&&!--depth){
       yield JSON.parse(partial+text.slice(start,i+1));
       start=-1;partial='';
     }
   }
   if(depth)partial+=text.slice(start);
 }
 if(depth)throw new Error('Incomplete museum catalog download');
}
function smgLicense(name){
 const clean=String(name??'').trim();
 const ccLicense=clean.match(/^CC (BY(?:-NC)?(?:-SA|-ND)?) (\d\.\d)$/i);
 if(ccLicense)return cc+'licenses/'+ccLicense[1].toLowerCase()+'/'+ccLicense[2]+'/';
 if(/open government licence/i.test(clean))return 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/';
 return licensed(clean);
}
function imageLocation(media){
 for (const size of ["large_thumbnail", "medium_thumbnail"]) {
   const location = media["@processed"]?.[size]?.location;
   if (location) return location;
 }
 const choices=Array.isArray(media.location)?media.location:[media.location];
 for(const size of ['large_thumbnail','medium_thumbnail']){
   for(const location of choices){
     const value=typeof location==='string'?location:location?.location??location?.value??location?.path??'';
     if(value.includes(size))return value;
   }
 }
 return choices.find(x=>typeof x==='string');
}
export async function scienceMuseum(terms){
 const r=await fetch(scienceArchive,{signal:AbortSignal.timeout(120_000)});
 if(!r.ok)throw new Error('Science Museum Group catalog download returned '+r.status);
 const stream=unzipJson(Buffer.from(await r.arrayBuffer()));
 const matches=new Map();
 let count=0;
 for await(const record of readObjects(stream)){
    count++;
    const a=record.attributes??record;
    const titles=[a.title].flat().map(x=>typeof x==='string'?x:x?.value??'').filter(Boolean);
    const names=[a.object_name??a.name??a.objectName??a.object_type].flat().map(x=>typeof x==='string'?x:x?.value??x?.name??'').filter(Boolean);
    const keys=[...new Set([...titles,...names].map(normalizeType))].filter(k=>terms.has(k));
    if(!keys.length)continue;
    if(/advertis|trade card|drawing|photograph|patent|instruction|poster|cartoon|specimen sheet/i.test(titles[0]??''))continue;
    const mediaList=a.multimedia??record.multimedia??record.media;
    let image;
    for(const media of [mediaList].flat().filter(Boolean)){
      const rights = media.legal?.rights ?? media["@processed"]?.large_thumbnail?.legal?.rights;
      const licence=[rights].flat().find(x=>x && smgLicense(x.licence));
      const location=imageLocation(media);
      const id=record["@admin"]?.uid??record.id??record.uid??a.uid;
      if(!licence||!location||!id)continue;
      const url=new URL(location,scienceBase).href;
      if(!url.startsWith(scienceBase+'/'))continue;
      const sourceUrl='https://collection.sciencemuseumgroup.org.uk/objects/'+id+'/'+slug(titles[0]||keys[0]);
      const credit=[licence.copyright,media.credit?.value??'Science Museum Group Collection',licence.licence].filter(Boolean).join(' · ');
      image={url,sourceUrl,credit,licenseUrl:smgLicense(licence.licence)};
      break;
    }
    if(!image)continue;
    for(const key of keys){
      const score=titles.some(x=>normalizeType(x)===key)?3:1;
      if((matches.get(key)?.score??0)>=score)continue;
      matches.set(key,{score,image});
    }
 }
 console.log('Science Museum Group catalog',count,'records,',matches.size,'matches');
 return [...matches];
}
function csvRows(text) {
  const records = [];
  let fields = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (ch === "," || ch === "\n")) {
      fields.push(value);
      value = "";
      if (ch === "\n") {
        records.push(fields);
        fields = [];
      }
    } else if (ch !== "\r") value += ch;
  }
  if (value || fields.length) records.push([...fields, value]);
  return records;
}

export async function openImages(terms) {
  const origin = "https://storage.googleapis.com/openimages/";
  const files = [
    "v5/class-descriptions-boxable.csv",
    "v5/validation-annotations-bbox.csv",
    "2018_04/validation/validation-images-with-rotation.csv",
  ];
  const documents = await Promise.all(files.map(async file => {
    const r = await fetch(origin + file, { signal: AbortSignal.timeout(30_000) });
    if (!r.ok) throw new Error("Open Images metadata returned " + r.status + " for " + file);
    return r.text();
  }));
  const allClasses = new Map(csvRows(documents[0]).map(([id, label]) => [id, norm(label)]));
  const labeled = csvRows(documents[1]);
  const labels = labeled.shift();
  const positions = ["ImageID", "LabelName", "XMin", "XMax", "YMin", "YMax", "IsOccluded", "IsTruncated", "IsGroupOf", "IsDepiction", "IsInside"].map(label => labels.indexOf(label));
  if (positions.some(n => n < 0)) throw new Error("Unexpected Open Images bounding-box fields");

  const rejected = new Set();
  const candidates = new Map();
  for (const fields of labeled) {
    const [id, label, xmin, xmax, ymin, ymax, ...flags] = positions.map(i => fields[i]);
    const term = allClasses.get(label);
    const area = (Number(xmax) - Number(xmin)) * (Number(ymax) - Number(ymin));
    if (/^(person|man|woman|boy|girl|human face)$/.test(term) && area > 0.09) rejected.add(id);
    if (!terms.has(term) || area < 0.32 || flags.some(flag => flag !== "0")) continue;
    const centered = Math.abs(1 - Number(xmin) - Number(xmax)) + Math.abs(1 - Number(ymin) - Number(ymax));
    if (!candidates.has(term)) candidates.set(term, []);
    candidates.get(term).push({ id, score: area - centered * 0.2 });
  }

  const metadata = csvRows(documents[2]);
  const imageFields = metadata.shift();
  const fields = ["ImageID", "OriginalLandingURL", "License", "Author"].map(name => imageFields.indexOf(name));
  if (fields.some(n => n < 0)) throw new Error("Unexpected Open Images attribution fields");
  const photos = new Map();
  for (const row of metadata) {
    const [id, page, licence, author] = fields.map(index => row[index]);
    const licenseUrl = licence?.replace(/^http:/, "https:");
    const sourceUrl = page?.replace(/^http:/, "https:");
    if (!licenseUrl?.startsWith(cc) || !sourceUrl?.startsWith("https://") || !author) continue;
    photos.set(id, {
      url: "https://open-images-dataset.s3.amazonaws.com/validation/" + id + ".jpg",
      credit: author + " · Open Images",
      sourceUrl,
      licenseUrl,
    });
  }

  const results = await pool([...candidates], 4, async ([term, images]) => {
    images.sort((a, b) => b.score - a.score);
    for (const { id, score } of images.filter(image => !rejected.has(image.id)).slice(0, 4)) {
      const image = photos.get(id);
      if (image && await ping(image.url, "image")) return [[term, { image, score }]];
    }
  });
  console.log("Open Images foreground matches:", results.length);
  return results;
}
const fruitFolders = {
  almond: "Almonds 1", almonds: "Almonds 1", apple: "Apple 10",
  avocado: "Avocado Green 1", banana: "Banana 2", blackberry: "Blackberry 1",
  cabbage: "cabbage_white_1", cantaloupe: "Cantaloupe 3", carambola: "Carambola 2",
  carrot: "Carrot 1", celery: "Celery 1", cherry: "Cherry 3", cucumber: "Cucumber 1",
  date: "Dates 2", "dragon fruit": "Pitahaya red 2", eggplant: "eggplant_long_1",
  garlic: "garlic bulb 1", ginger: "Ginger 1", grape: "Grape 1", kiwifruit: "Kiwi 3",
  nectarine: "Nectarine Flat 2", onion: "Onion 2", orange: "Orange 2",
  papaya: "Papaya 2", peach: "Peach 3", peanut: "Peanut shell 1x 1", peanuts: "Peanut shell 1x 1",
  pear: "Pear 1", "bell pepper": "Pepper Red 2", pistachio: "Pistachio 1",
  pistachios: "Pistachio 1", plum: "Plum 4", quince: "Quince 2", raspberry: "Raspberry 2",
  "star fruit": "Carambola 2", strawberry: "Strawberry 2", tomato: "Tomato 1", zucchini: "Zucchini Green 1",
};

export async function fruits360(terms) {
  const repo = "fruits-360/fruits-360-original-size";
  const directories = Object.entries(fruitFolders).filter(([term]) => terms.has(term));
  const matches = await pool(directories, 4, async ([term, folder]) => {
    const subdirectory = "Training/" + encodeURIComponent(folder);
    const original = "https://raw.githubusercontent.com/" + repo + "/main/" + subdirectory + "/";
    let filename;
    for (const candidate of ["r0_0.jpg", "0.jpg", "r_0.jpg"]) {
      if (await ping(original + candidate, "image")) {
        filename = candidate;
        break;
      }
    }
    if (!filename) {
      const listing = await fetchText("https://api.github.com/repos/" + repo + "/contents/" + subdirectory, true);
      filename = Array.isArray(listing) ? listing.find(file => /\.jpg$/i.test(file.name) && file.size > 3000)?.name : undefined;
    }
    if (!filename) return;
    return [[term, { score: 1, image: {
      url: original + encodeURIComponent(filename),
      sourceUrl: "https://github.com/" + repo + "/blob/main/" + subdirectory + "/" + encodeURIComponent(filename),
      credit: "Mihai Oltean and Horea Mureșan · Fruits-360 · CC BY-SA 4.0",
      licenseUrl: cc + "licenses/by-sa/4.0/",
    } }]];
  });
  console.log("Fruits-360 matches:", matches.length);
  return matches;
}
