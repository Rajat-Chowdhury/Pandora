import {queryWords,queryConcepts,searchItems,type GraphItem} from "./graph";

/** Only bypass AI when every meaningful concept is supported by the loaded library. */
export function localSearch(items:GraphItem[],query:string):string[]|null {
  const words=queryWords(query);
  if(!words.length || words.some(word=>/^(without|not|except|exclude|before|after|between|recent|recently|last|today|yesterday|newest|oldest|best|similar|favourite|favorite|week|month|year|\d+)$/.test(word)))return null;
  if(/\b(without|not|except|exclude)\b/i.test(query))return null;
  const concepts=queryConcepts(words,[...new Set(items.flatMap(item=>item.tags.flatMap(tag=>tag.split("/"))))]);
  const matches=concepts.map(concept=>searchItems(items,concept));
  if(matches.some(set=>!set?.size))return null;
  const ids=[...(matches[0]??[])].filter(id=>matches.every(set=>set!.has(id)));
  return ids.length?ids:null;
}
