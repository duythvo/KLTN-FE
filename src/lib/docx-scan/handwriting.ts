import { paragraphText } from "./xml";

export interface HandwritingRange { from:number; to:number }
/** Handwriting blanks only: never decimal separators, ordinary ellipses in prose or numbering. */
export function handwritingRanges(text:string):HandwritingRange[] {
  const ranges:HandwritingRange[]=[];
  for(const match of text.matchAll(/\.{4,}|．{4,}|_{3,}|…{2,}/g))ranges.push({from:match.index,to:match.index+match[0].length});
  if(/^[\s.．_…]+$/u.test(text)&&/[.．_…]/u.test(text)) {
    const start=text.search(/\S/u),end=text.trimEnd().length;
    ranges.push({from:start,to:end});
  }
  const label=/[:：]([ \t]*[.．_…][.．_… \t]*)$/u.exec(text);
  if(label){const from=label.index+1;const first=text.slice(from).search(/[.．_…]/u);ranges.push({from:from+first,to:text.trimEnd().length});}
  return ranges.sort((a,b)=>a.from-b.from).reduce<HandwritingRange[]>((result,range)=>{
    const last=result.at(-1);if(last&&range.from<=last.to)last.to=Math.max(last.to,range.to);else result.push({...range});return result;
  },[]);
}
export function paragraphHandwriting(p:Element):HandwritingRange[] {
  return handwritingTextRanges(paragraphText(p).text);
}
export function handwritingTextRanges(text:string):HandwritingRange[] {
  const ranges=handwritingRanges(text);
  // A tab on an otherwise empty writing line, or after a label, can draw dots via w:leader.
  // Remove the displayed tab, retaining tab stops/style definitions and paragraph height.
  if(!text.trim()||/[:：][ \t]+$/u.test(text))for(const match of text.matchAll(/\t/g))ranges.push({from:match.index,to:match.index+1});
  return ranges.sort((a,b)=>a.from-b.from).reduce<HandwritingRange[]>((all,range)=>{const last=all.at(-1);if(last&&last.to>=range.from)last.to=Math.max(last.to,range.to);else all.push({...range});return all;},[]);
}

/** Split around marker replacements and insertion points, retaining their source offsets. */
export function uncoveredHandwriting(ranges:HandwritingRange[],occupied:{from:number;to:number}[]):HandwritingRange[] {
  let result=ranges;
  for(const range of occupied)result=result.flatMap(part=>{
    if(range.from===range.to)return range.from>part.from&&range.from<part.to?[{from:part.from,to:range.from},{from:range.from,to:part.to}]:[part];
    if(range.from>=part.to||range.to<=part.from)return [part];
    return [...(part.from<range.from?[{from:part.from,to:range.from}]:[]),...(part.to>range.to?[{from:range.to,to:part.to}]:[])];
  });
  return result.filter(r=>r.to>r.from);
}
