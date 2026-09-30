import { useState } from "react";
import { toast } from "sonner";
import Icon from "../components/Icon";
import PageHead from "../components/PageHead";
import ModuleTabs from "../components/ModuleTabs";
import { GradeBand, seedGrades, useCollection } from "../lib/schoolData";

export default function Grading(){
 const [saved,api]=useCollection("grades");
 const [grades,setGrades]=useState<GradeBand[]>(saved);
 const problems=grades.flatMap((g,i)=>[!g.id.trim()&&`Row ${i+1}: grade name is required`,g.min>g.max&&`${g.id||`Row ${i+1}`}: minimum is above maximum`,...grades.slice(i+1).filter(o=>o.min<=g.max&&g.min<=o.max).map(o=>`${g.id} overlaps ${o.id}`)]).filter(Boolean) as string[];
 const set=(index:number,patch:Partial<GradeBand>)=>setGrades(grades.map((g,i)=>i===index?{...g,...patch}:g));
 const save=()=>{if(problems.length){toast.error(problems[0]);return}api.replaceAll([...grades].sort((a,b)=>b.min-a.min));toast.success("Grading system saved — results and report cards now use it")};
 return <div className="operations-page"><PageHead title="Grading System" description="Configure score ranges, grade points and remarks. Used by results, report cards and reports."><button className="btn btn-light" onClick={()=>{setGrades(seedGrades());toast.success("Default scale restored — save to apply")}}><Icon name="refresh" size={15}/> Restore Default</button><button className="btn btn-primary" onClick={()=>setGrades([...grades,{id:"",min:0,max:0,point:0,remark:""}])}><Icon name="plus" size={16}/> Add Grade</button></PageHead><ModuleTabs group="exams"/><section className="panel grade-editor"><table><thead><tr><th>Grade</th><th>Minimum Score (%)</th><th>Maximum Score (%)</th><th>Grade Point</th><th>Remark</th><th></th></tr></thead><tbody>{grades.map((g,index)=><tr key={index}><td><input value={g.id} onChange={e=>set(index,{id:e.target.value})}/></td><td><input type="number" min={0} max={100} value={g.min} onChange={e=>set(index,{min:Number(e.target.value)})}/></td><td><input type="number" min={0} max={100} value={g.max} onChange={e=>set(index,{max:Number(e.target.value)})}/></td><td><input type="number" step="0.1" value={g.point} onChange={e=>set(index,{point:Number(e.target.value)})}/></td><td><input value={g.remark} onChange={e=>set(index,{remark:e.target.value})}/></td><td><button className="row-delete" onClick={()=>setGrades(grades.filter((_,i)=>i!==index))}><Icon name="delete" size={15}/></button></td></tr>)}</tbody></table>{problems.length>0&&<div className="conflict-alert grade-problems">{problems.map(p=><div key={p}>{p}</div>)}</div>}<div className="form-actions"><button className="btn btn-primary" onClick={save}>Save Grading System</button></div></section></div>}
