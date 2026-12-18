import {Link} from 'react-router';
import type {LucideIcon} from 'lucide-react';
import type {ReactNode} from 'react';
export function EmptyState({icon:Icon,title,text,action,to,children}:{icon:LucideIcon;title:string;text:string;action:string;to:string;children?:ReactNode}) {
  return <section className={'empty'+(children?' empty-world':'')}><div className="empty-content"><span className="empty-icon"><Icon size={25} aria-hidden="true"/></span><h2>{title}</h2><p>{text}</p><Link className="cta" to={to}>{action}</Link></div>{children}</section>;
}
