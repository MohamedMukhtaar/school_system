import { useEffect, useState } from "react";
import { toast } from "sonner";
import Icon from "../components/Icon";


import { GradeBand, seedGrades, useCollection } from "../lib/schoolData";
import { apiError } from "../lib/remote";

export default function Grading(){
 const [saved,api]=useCollection("grades");
 const [grades,setGrades]=useState<GradeBand[]>(saved);
 const [busy,setBusy]=useState(false);
 // the scale is loaded from the database; show it once it arrives
 useEffect(()=>{setGrades(saved)},[saved]);
 // one clear message per problem; unnamed rows are reported once and left out of the overlap check
 const label=(g:GradeBand,i:number)=>g.id.trim()||`Row ${i+1}`;
 const problems=[...new Set(grades.flatMap((g,i)=>{
  if(!g.id.trim())return [`Row ${i+1}: enter a grade name and its score range`];
  const found:string[]=[];
  if(g.min>g.max)found.push(`${label(g,i)}: minimum score is above the maximum`);
  if(grades.some((o,j)=>j<i&&o.id.trim().toLowerCase()===g.id.trim().toLowerCase()))found.push(`${label(g,i)}: this grade name is used more than once`);
  grades.forEach((o,j)=>{if(j>i&&o.id.trim()&&o.min<=g.max&&g.min<=o.max)found.push(`${label(g,i)} (${g.min}–${g.max}) overlaps ${label(o,j)} (${o.min}–${o.max})`)});
  return found;
 }))];
 const dirty=JSON.stringify(grades)!==JSON.stringify(saved);
 const set=(index:number,patch:Partial<GradeBand>)=>setGrades(grades.map((g,i)=>i===index?{...g,...patch}:g));
 const save=async()=>{if(problems.length){toast.error(problems[0]);return}setBusy(true);try{await api.replaceAll([...grades].sort((a,b)=>b.min-a.min));toast.success("Grading system saved — results and report cards now use it")}catch(error){toast.error(apiError(error))}finally{setBusy(false)}};
 return <div className="settings-grading"><div className="settings-title"><div><h2>Grading System</h2><p>Score ranges, grade points and remarks used by results, report cards and reports.</p></div><div className="settings-title-actions"><button className="btn btn-light" onClick={()=>{setGrades(seedGrades());toast.success("Default scale restored — save to apply")}}><Icon name="refresh" size={15}/> Restore Default</button><button className="btn btn-primary" onClick={()=>setGrades(current=>[...current,{id:"",min:0,max:0,point:0,remark:""}])}><Icon name="plus" size={16}/> Add Grade</button></div></div><section className="panel grade-editor"><table><thead><tr><th>Grade</th><th>Minimum Score (%)</th><th>Maximum Score (%)</th><th>Grade Point</th><th>Remark</th><th></th></tr></thead><tbody>{grades.map((g,index)=><tr key={index}><td><input value={g.id} onChange={e=>set(index,{id:e.target.value})}/></td><td><input type="number" min={0} max={100} value={g.min} onChange={e=>set(index,{min:Number(e.target.value)})}/></td><td><input type="number" min={0} max={100} value={g.max} onChange={e=>set(index,{max:Number(e.target.value)})}/></td><td><input type="number" step="0.1" value={g.point} onChange={e=>set(index,{point:Number(e.target.value)})}/></td><td><input value={g.remark} onChange={e=>set(index,{remark:e.target.value})}/></td><td><button className="row-delete" onClick={()=>setGrades(grades.filter((_,i)=>i!==index))}><Icon name="delete" size={15}/></button></td></tr>)}</tbody></table>{problems.length>0&&<div className="conflict-alert grade-problems">{problems.slice(0,5).map(p=><div key={p}>{p}</div>)}{problems.length>5&&<div>…and {problems.length-5} more</div>}</div>}<div className="form-actions"><button className="btn btn-primary" onClick={save} disabled={busy||!dirty||problems.length>0}>{busy?"Saving…":"Save Grading System"}</button></div></section></div>}
