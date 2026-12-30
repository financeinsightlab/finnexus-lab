export const WORKFLOW_CATEGORIES=['Finance & cash','Planning & forecasts','Commerce & inventory','Accounting & controls','Customers & marketing'] as const;
export type WorkflowCategory=typeof WORKFLOW_CATEGORIES[number];
export function workflowMatches({title,purpose,category,roleNames,ready}:{title:string;purpose:string;category:WorkflowCategory;roleNames:string[];ready:boolean},{query,category:chosen,readyOnly}:{query:string;category:WorkflowCategory|'all';readyOnly:boolean}){
 if(chosen!=='all'&&category!==chosen||readyOnly&&!ready)return false;
 const haystack=[title,purpose,category,...roleNames].join(' ').toLocaleLowerCase('en');
 return query.trim().toLocaleLowerCase('en').split(/\s+/).filter(Boolean).every(token=>haystack.includes(token));
}
