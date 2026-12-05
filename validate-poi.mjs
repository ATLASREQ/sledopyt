#!/usr/bin/env node
/* Проверка данных точек интереса.  Запуск из корня репозитория:  node tools/validate-poi.mjs  */
import {readFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const CATS=['arch','art','park','history','yard'];
const SIZES=['L','M','S'];
const BOX={w:36.8,s:55.3,e:38.4,n:56.1};            // совпадает с maxBounds карты в index.html
let errors=0,warns=0,total=0;
const err=m=>{errors++;console.error('✖ '+m);};
const warn=m=>{warns++;console.warn('⚠ '+m);};

const idxPath=join(root,'data','index.json');
if(!existsSync(idxPath)){err('нет data/index.json');process.exit(1);}
let idx;try{idx=JSON.parse(readFileSync(idxPath,'utf8'));}catch(e){err('data/index.json: '+e.message);process.exit(1);}
if(!Array.isArray(idx.files))err('data/index.json: нужен массив "files"');

const ids=new Map();
for(const f of idx.files||[]){
  const p=join(root,'data',f.file);
  if(!existsSync(p)){err(`${f.file}: файл не найден`);continue;}
  let j;try{j=JSON.parse(readFileSync(p,'utf8'));}catch(e){err(`${f.file}: некорректный JSON — ${e.message}`);continue;}
  const list=Array.isArray(j)?j:j.pois;
  if(!Array.isArray(list)){err(`${f.file}: ожидается массив точек или {"pois":[...]}`);continue;}
  list.forEach((p,i)=>{
    const where=`${f.file} #${i+1}${p&&p.id?' ('+p.id+')':''}`;
    total++;
    if(!p||typeof p.id!=='string'||!p.id.trim())return err(`${where}: нет id`);
    if(/\s/.test(p.id))err(`${where}: в id не должно быть пробелов`);
    if(ids.has(p.id))err(`${where}: id уже есть в ${ids.get(p.id)}`);else ids.set(p.id,f.file);
    if(!p.n)err(`${where}: нет названия "n"`);
    if(!CATS.includes(p.cat))err(`${where}: cat должен быть один из ${CATS.join(', ')}`);
    if(!SIZES.includes(p.size))err(`${where}: size должен быть L, M или S`);
    if(typeof p.lat!=='number'||typeof p.lng!=='number')err(`${where}: lat/lng должны быть числами`);
    else{
      if(p.lat<BOX.s||p.lat>BOX.n||p.lng<BOX.w||p.lng>BOX.e)err(`${where}: координаты вне Москвы (lat/lng перепутаны?)`);
      if(f.bbox&&(p.lng<f.bbox[0]||p.lng>f.bbox[2]||p.lat<f.bbox[1]||p.lat>f.bbox[3]))warn(`${where}: точка вне bbox файла в index.json`);
    }
    if(!p.fact)warn(`${where}: пустой "fact"`);
    if(!p.hint)warn(`${where}: пустой "hint"`);
  });
}
console.log(`\nТочек: ${total}, ошибок: ${errors}, предупреждений: ${warns}`);
process.exit(errors?1:0);
