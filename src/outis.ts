export const modules = ['할 일·체크리스트','운동·활동 기록','메모·자유 노트','습관·루틴','공부 시간·학습 기록','일정·캘린더','수입·지출 기록','클립클립','크로스필드','AI 사용량','외부 자산 조회'];
export const looks={sprout:'새싹',cat:'고양이',bot:'로봇',octo:'문어'} as const;
export type Look=keyof typeof looks;
export type Somebody = {id:string; name:string; modules:number[]; look?:Look; color?:string};
