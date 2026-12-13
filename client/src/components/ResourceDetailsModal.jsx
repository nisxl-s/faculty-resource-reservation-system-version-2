import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ArrowUpRight, MapPin, Cpu, Building2 } from 'lucide-react';
import ResourceSpecs from './ResourceSpecs';
import ResourceThumbnail from './ResourceThumbnail';
export default function ResourceDetailsModal({ resource, onClose, onBook, onEdit, onDelete, resources = [] }) {
 const root=useRef(null);
 const [selectedPhoto, setSelectedPhoto] = useState(0);
 useEffect(()=>{
  const previous=document.activeElement, overflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  const siblings=[...root.current.parentElement.children].filter(el=>el!==root.current && !el.classList.contains('resource-detail-overlay'));
  const before=siblings.map(el=>el.inert); siblings.forEach(el=>{el.inert=true;});
  root.current.querySelector('button')?.focus();
  const keys=event=>{
   if(event.key==='Escape')onClose();
   if(event.key==='Tab') { const buttons=[...root.current.querySelectorAll('button:not(:disabled),a[href]')]; const first=buttons[0],last=buttons[buttons.length-1]; if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();} }
  };
  document.addEventListener('keydown',keys);
  return ()=>{document.body.style.overflow=overflow;siblings.forEach((el,i)=>{el.inert=before[i];});document.removeEventListener('keydown',keys);previous?.focus();};
 },[onClose]);
 const admin = Boolean(onEdit && onDelete);
 const dateLabel = value => {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleString('en-GB', {timeZone:'Asia/Colombo',dateStyle:'medium',timeStyle:'short'});
 };
 const parent = resources.find(item => Number(item.id) === Number(resource.parent_resource_id));
 const images = Array.isArray(resource.images) ? resource.images : [];
 const equipment=resource.type==='equipment';
 return createPortal(<><div className="resource-detail-overlay" onClick={onClose}/><section className="resource-detail-dialog" ref={root} role="dialog" aria-modal="true" aria-labelledby="resource-detail-title">
  <header className="resource-detail-header"><span className="resource-detail-symbol">{equipment?<Cpu size={24}/>:<Building2 size={24}/>}</span><div><span className="resource-detail-eyebrow">{equipment?'EQUIPMENT':'CAMPUS SPACE'}</span><h2 id="resource-detail-title">{resource.name}</h2></div><button type="button" className="resource-icon-button" onClick={onClose} aria-label="Close resource details"><X size={20}/></button></header>
  <div className="resource-detail-body"><ResourceThumbnail images={resource.images} type={resource.type} name={resource.name} size="md"/>
   <p className="resource-detail-location"><MapPin size={16}/>{[resource.building,resource.floor,resource.location].filter(Boolean).join(' · ') || 'Location not specified'}</p>
   <p className="resource-description">{resource.description || (admin ? 'No description provided.' : equipment?'Review the item specifications and collection instructions before reserving.':'Review seating capacity, facilities and access information before reserving.')}</p>
   <ResourceSpecs resource={resource}/>
   {admin && <section className="resource-specs" aria-label="Administration details"><h3>Resource record</h3><dl className="resource-specs-grid">
    <div><dt>Resource ID</dt><dd>{resource.id}</dd></div>
    <div><dt>Resource type</dt><dd>{({classroom:'Classroom',lab:'Laboratory',hall:'Hall / Auditorium',equipment:'Equipment',other:'Other'})[resource.type] || resource.type}</dd></div>
    <div><dt>Status</dt><dd>{resource.status}</dd></div>
    <div><dt>Data status</dt><dd>{resource.is_sample ? 'Sample inventory' : 'Non-sample inventory'}</dd></div>
    <div><dt>Building</dt><dd>{resource.building || 'Not specified'}</dd></div>
    <div><dt>Location</dt><dd>{resource.location || 'Not specified'}</dd></div>
    <div><dt>Created date · Sri Lanka time</dt><dd>{dateLabel(resource.created_at)}</dd></div>
    <div><dt>Last changed · Sri Lanka time</dt><dd>{dateLabel(resource.updated_at)}</dd></div>
    {Boolean(resource.parent_resource_id) && <div className="resource-spec-wide"><dt>Assigned venue</dt><dd>{parent ? parent.name + ' (' + (parent.asset_code || parent.id) + ')' : 'Resource #' + resource.parent_resource_id}</dd></div>}
    {resource.type !== 'equipment' && <div><dt>Computers</dt><dd>{resource.computer_count ?? 'Not specified'}</dd></div>}
   </dl></section>}
   {admin && images.length > 0 && <section className="resource-specs"><h3>Resource photos ({images.length})</h3><img className="admin-resource-photo-preview" src={images[selectedPhoto]} alt={resource.name + " — selected photo"}/><div className="admin-resource-photos">{images.map((src,index) => <button type="button" key={index} onClick={() => setSelectedPhoto(index)} aria-pressed={selectedPhoto === index} aria-label={'Show resource photo ' + (index + 1)}><img src={src} alt={resource.name + ' — photo ' + (index + 1)} loading="lazy"/></button>)}</div></section>}
  </div>
  <footer className="resource-detail-actions"><span>{resource.status==='available'?'Available to request':'Currently '+resource.status}</span>{admin ? <div className="admin-resource-actions"><button type="button" onClick={() => onEdit(resource)}>Edit resource</button><button type="button" className="admin-resource-delete" onClick={() => onDelete(resource)}>Delete resource</button></div> : <button type="button" onClick={()=>onBook(resource.id || resource.resource_id)} disabled={resource.status!=='available'}>{equipment?'Reserve equipment':'Reserve space'}<ArrowUpRight size={16}/></button>}</footer>
 </section></>, document.body);
}
