export const shelf=[1,0,5,6,4,2];
export const visibleName=['할 일','운동·루틴','메모','','공부 시간','일정','수입·지출'];
export const attached=(ms:number[],m:number)=>ms.includes(m)||(m===1&&ms.includes(3));
export const toggleModule=(ms:number[],m:number)=>attached(ms,m)?ms.filter(x=>x!==m&&!(m===1&&x===3)):[...ms,m];
export type Move={name:string;value:number;unit:'회'|'kg'|'초';reps?:number};
export type Favorite=Pick<Move,'name'|'unit'>&{id:string};
export const moveText=(m:Move)=>`${m.name} ${m.value}${m.unit}${m.unit==='kg'&&m.reps?` × ${m.reps}회`:''}`;
export type Routine={id:string;gid:string;name:string;moves:Move[]};
export type Round=Routine&{routine:string;day:string;number:number};
export function validValue(n:unknown,unit:string){return typeof n==='number'&&Number.isFinite(n)&&n>0&&n<=1000000&&(unit!=='회'||Number.isInteger(n))}
