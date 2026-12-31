import {RICH_MARKS,validateRichBlocks} from './model.mjs';

// Rebuild from validated data with DOM APIs only. No markup is ever interpreted
// from note text, imports, or the clipboard.
export function renderRichDom(root,blocks){
 validateRichBlocks(blocks);
 const doc=root.ownerDocument;root.replaceChildren();
 let list=null,listKind='';
 for(const block of blocks){
  let line;
  if(block.kind==='paragraph'){list=null;listKind='';line=doc.createElement('div');root.append(line)}
  else{
   if(listKind!==block.kind||!list){list=doc.createElement(block.kind==='bullet'?'ul':'ol');root.append(list);listKind=block.kind}
   line=doc.createElement('li');list.append(line);
  }
  for(const run of block.runs){
   let part=doc.createTextNode(run.text);
   for(const [tag,bit] of [['strong',RICH_MARKS.bold],['em',RICH_MARKS.italic],['u',RICH_MARKS.underline],['s',RICH_MARKS.strike]]){
    if(run.marks&bit){const wrapper=doc.createElement(tag);wrapper.append(part);part=wrapper}
   }
   line.append(part);
  }
  if(!block.runs.length)line.append(doc.createElement('br'));
 }
}
function markStyle(node,mask){
 const tag=node.tagName?.toUpperCase()||'';
 if(tag==='B'||tag==='STRONG')mask|=RICH_MARKS.bold;
 if(tag==='I'||tag==='EM')mask|=RICH_MARKS.italic;
 if(tag==='U')mask|=RICH_MARKS.underline;
 if(['S','STRIKE','DEL'].includes(tag))mask|=RICH_MARKS.strike;
 const style=node.style;
 if(style){
  const weight=style.fontWeight;
  if(weight==='bold'||weight==='bolder'||parseInt(weight,10)>=600)mask|=RICH_MARKS.bold;
  else if(weight==='normal'||(weight&&Number.isFinite(parseInt(weight,10))))mask&=~RICH_MARKS.bold;
  if(style.fontStyle==='italic'||style.fontStyle==='oblique')mask|=RICH_MARKS.italic;
  else if(style.fontStyle==='normal')mask&=~RICH_MARKS.italic;
  const decoration=style.textDecorationLine||style.textDecoration||'';
  if(decoration==='none')mask&=~(RICH_MARKS.underline|RICH_MARKS.strike);
  if(decoration.includes('underline'))mask|=RICH_MARKS.underline;
  if(decoration.includes('line-through'))mask|=RICH_MARKS.strike;
 }
 return mask;
}
const BLOCK=new Set(['DIV','P','LI','SECTION','ARTICLE','BLOCKQUOTE','PRE','H1','H2','H3','H4','H5','H6']);
const IGNORE=new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','MATH','TEMPLATE','NOSCRIPT','IMG','VIDEO','AUDIO']);
// Serialize only text, four fixed mark bits and three line types. Browser
// editing may produce nested inline nodes or CSS spans; everything else is
// discarded as structure. Empty editor lines and browser BR placeholders are
// handled separately to preserve paragraph breaks.
export function readRichDom(root){
 const blocks=[];let kind='paragraph',runs=[],trailing=false;
 function flush(force=false){
  if(force||runs.length)blocks.push({kind,runs});
  runs=[];trailing=false;
 }
 function append(text,marks){
  const pieces=text.split(/\r\n|\r|\n/);
  for(let i=0;i<pieces.length;i++){
   if(i){flush(true);trailing=true}
   const part=pieces[i];if(!part)continue;
   const previous=runs[runs.length-1];
   if(previous?.marks===marks)previous.text+=part;else runs.push({text:part,marks});
   trailing=false;
  }
 }
 function visit(node,mask,context){
  if(node.nodeType===3){append(node.nodeValue||'',mask);return}
  if(node.nodeType!==1)return;
  const tag=node.tagName.toUpperCase();if(IGNORE.has(tag))return;
  const next=markStyle(node,mask),children=[...node.childNodes];
  if(tag==='BR'){flush(true);return}
  if(tag==='UL'||tag==='OL'){
   if(runs.length||trailing)flush(true);
   const previous=kind;kind=tag==='UL'?'bullet':'number';
   for(const child of children)visit(child,next,kind);
   if(runs.length||trailing)flush(true);
   kind=previous;return;
  }
  if(BLOCK.has(tag)){
   if(runs.length||trailing)flush(true);
   const before=blocks.length,previous=kind;kind=context;
   const placeholder=children.length===1&&children[0].nodeType===1&&children[0].tagName.toUpperCase()==='BR';
   if(!placeholder)for(const child of children)visit(child,next,context);
   if(runs.length||trailing||blocks.length===before)flush(true);
   kind=previous;return;
  }
  for(const child of children)visit(child,next,context);
 }
 for(const child of root.childNodes)visit(child,0,'paragraph');
 if(runs.length||trailing||!blocks.length)flush(true);
 return validateRichBlocks(blocks);
}
