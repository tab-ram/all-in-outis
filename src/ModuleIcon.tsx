import {ListChecks,Dumbbell,NotebookPen,Repeat2,BookOpen,CalendarDays,Wallet,Paperclip,Globe,Gauge,Landmark,Box} from 'lucide-react';
const icons=[ListChecks,Dumbbell,NotebookPen,Repeat2,BookOpen,CalendarDays,Wallet,Paperclip,Globe,Gauge,Landmark];
export default function ModuleIcon({m}:{m:number}){const Icon=icons[m]||Box;return <Icon size={18} strokeWidth={1.5} aria-hidden="true"/>}
