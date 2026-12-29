export function publicMatrix(
  groups: {code:string,title:string}[],
  rows: {committee:string,filled:number}[]
){
  return groups.flatMap(({code,title})=>{
    const names=[code.toLowerCase(),title.toLowerCase()]
    const matches=rows.filter(r=>names.includes(r.committee.trim().toLowerCase()))
    if(matches.length!==1 || !Number.isInteger(matches[0].filled) || matches[0].filled<0 || matches[0].filled>30)return []
    return [{committee:code,filled:matches[0].filled}]
  })
}
