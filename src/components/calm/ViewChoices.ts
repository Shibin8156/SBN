import {createContext} from 'react';
export const PrefContext=createContext<object>({});
import type { CalmLifeState } from '../../lib/calmLifeTypes';
export const views:Record<string,string[]> = {diary:['home','dashboard','report','insights','records'],logs:['urine','water','leak','bowel','dose','checkin','sediment'],tools:['reminders','notes','health-charts','diary-history','bible','emergency'],shelf:['all','read','reading','want'],ideas:['all','idea','purchase'],"calendar":["month","week","today"],"health":["wellness","lifecare"],"money":["Overview","Expenses","Bills","Savings","Credit"],"plans":["goals","routine","trips","review"],"family":["Home","Lists","Birthdays","Care","People"],"lists":["chores","groceries"],"reading":["Bible","Journal","Books","Practice","Watchlist"],"journal":["Gratitude","Entries","Mood","Garden"],"docs":["All","Due soon","Expired","Locked"],"layout":["3d","list"],"home":["home","vehicle"],"notes":["All","Pinned","Dates","Locked"],"orbit":["Plan","Review","Week"]};
export function choices(c:CalmLifeState,group:string){
 const keys=views[group];
 const visible=keys.filter(k=>Reflect.get(c.dashboardSections||{},group+'/'+k)!==false);
 const allowed=visible.length?visible:keys;
 return {has:(k:string)=>allowed.includes(k),pick:<T extends string>(k:T)=>allowed.includes(k)?k:allowed[0] as T};
}
