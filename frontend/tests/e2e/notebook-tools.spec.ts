import {test,expect,type Page} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {fixture,noOverflow,owner,tripId} from './planner-fixture'
import {weekStart,addDays} from '../../src/types/planner-notes'

async function tools(page:Page){
 const f=await fixture(page)
 const stamp=()=>new Date().toISOString()
 Object.assign(f.db,{planner_weeks:[],notebook_notes:[],trip_expenses:[]})
 // The shared fixture stores rows as sent; add the timestamps the database would set.
 await page.route('**/rest/v1/{notebook_notes,trip_expenses,planner_weeks}*',async route=>{
  const method=route.request().method()
  if(method!=='POST'&&method!=='PATCH')return route.fallback()
  const body={...route.request().postDataJSON(),updated_at:stamp(),...(method==='POST'?{created_at:stamp()}:{})}
  // Upsert on (user_id, week_start) as the database does, instead of appending a copy.
  if(route.request().url().includes('/planner_weeks'))f.db.planner_weeks=f.db.planner_weeks.filter(w=>w.week_start!==body.week_start)
  return route.fallback({postData:JSON.stringify(body)})
 })
 return f
}
async function shot(page:Page,name:string){await mkdir('test-results/notebook',{recursive:true});await page.screenshot({path:`test-results/notebook/${name}.png`,fullPage:true})}

for(const width of [390,1440])test(`weekly planner keeps tasks, goals and notes at ${width}px`,async({page})=>{
 const f=await tools(page);await page.setViewportSize({width,height:950})
 const monday=weekStart(new Date())
 f.db.planner_weeks.push({user_id:owner,week_start:addDays(monday,-7),focus:'',days:[[{id:'old-1',text:'Return library books',done:false},{id:'old-2',text:'Water the plants',done:true}],[],[],[],[],[],[]],goals:[],notes:''})
 await page.goto('/planner')
 await expect(page.getByRole('heading',{level:1,name:/^Week \d+$/})).toBeVisible()
 const mondayLabel=new Date(monday+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})
 const add=page.getByRole('textbox',{name:`Add a task for ${mondayLabel}`})
 await add.fill('Post the postcards');await add.press('Enter')
 await page.getByRole('textbox',{name:'Add a goal for this week'}).fill('Write three letters');await page.getByRole('textbox',{name:'Add a goal for this week'}).press('Enter')
 await page.getByLabel('This week, I want to').fill('slow down')
 await page.getByRole('checkbox',{name:'Post the postcards'}).check()
 await expect(page.getByText('1 of 2 done')).toBeVisible()
 await expect(page.getByRole('status').filter({hasText:'Saved'})).toBeVisible()
 const saved=f.db.planner_weeks.find(w=>w.week_start===monday)
 expect(saved.focus).toBe('slow down');expect(saved.days[0][0]).toMatchObject({text:'Post the postcards',done:true});expect(saved.goals[0].text).toBe('Write three letters')
 await page.getByRole('button',{name:'Bring over last week’s unfinished tasks'}).click()
 await expect(page.getByText('1 unfinished task moved to Monday.')).toBeVisible()
 await expect(page.getByRole('checkbox',{name:'Return library books'})).toBeVisible()
 await expect(page.getByRole('checkbox',{name:'Water the plants'})).toHaveCount(0)
 await noOverflow(page);await shot(page,`planner-${width}`)
 await page.getByRole('button',{name:'Next week'}).click();await expect(page).toHaveURL(new RegExp('/planner/'+addDays(monday,7)))
 await page.getByRole('button',{name:/Previous week/}).click();await expect(page.getByRole('checkbox',{name:'Return library books'})).toBeVisible()
})

test('weekly planner keeps the draft and offers a retry when saving fails',async({page})=>{
 const f=await tools(page);await page.goto('/planner')
 await expect(page.getByLabel('This week, I want to')).toBeVisible()
 f.fail('planner_weeks')
 await page.getByLabel('This week, I want to').fill('rest')
 await expect(page.getByRole('alert')).toContainText('could not be saved')
 await expect(page.getByLabel('This week, I want to')).toHaveValue('rest')
 await page.getByRole('button',{name:'Save again'}).click()
 await expect(page.getByRole('status').filter({hasText:'Saved'})).toBeVisible()
})

for(const width of [390,1440])test(`notes board creates, pins, filters and deletes notes at ${width}px`,async({page})=>{
 const f=await tools(page);await page.setViewportSize({width,height:950})
 await page.goto('/notes')
 await expect(page.getByRole('heading',{name:'Your card drawer is empty.'})).toBeVisible()
 await page.getByRole('button',{name:'Write your first note'}).click()
 const sheet=page.getByRole('dialog',{name:'New note'})
 await sheet.getByLabel('Title').fill('Books to borrow');await sheet.getByLabel('Note').fill('The Hobbit\nA field guide to birds');await sheet.getByLabel('Tags').fill('books, Reading')
 await sheet.getByRole('button',{name:'Save note'}).click();await expect(sheet).toBeHidden()
 await page.getByRole('button',{name:'New sticky slip'}).click()
 const sticky=page.getByRole('dialog',{name:'New note'})
 await sticky.getByLabel('Note').fill('Buy stamps on Friday');await sticky.getByRole('radio',{name:'Rose'}).check();await sticky.getByRole('button',{name:'Save note'}).click();await expect(sticky).toBeHidden()
 expect(f.db.notebook_notes).toHaveLength(2)
 expect(f.db.notebook_notes.find(n=>n.title==='Books to borrow')).toMatchObject({style:'index',tags:['books','reading']})
 expect(f.db.notebook_notes.find(n=>n.body==='Buy stamps on Friday')).toMatchObject({style:'sticky',color:'rose'})
 await page.getByRole('button',{name:'Pin Books to borrow'}).click()
 await expect(page.getByRole('button',{name:'Unpin Books to borrow'})).toHaveAttribute('aria-pressed','true')
 await page.getByRole('group',{name:'Filter by tag'}).getByRole('button',{name:'books'}).click()
 await expect(page.getByRole('button',{name:'Edit note'})).toHaveCount(0)
 await page.getByRole('group',{name:'Filter by tag'}).getByRole('button',{name:'All'}).click()
 await page.getByPlaceholder('Search notes').fill('stamps');await expect(page.getByRole('button',{name:'Edit Books to borrow'})).toHaveCount(0);await page.getByPlaceholder('Search notes').fill('')
 await noOverflow(page);await shot(page,`notes-${width}`)
 await page.getByRole('button',{name:'Edit Books to borrow'}).click()
 const edit=page.getByRole('dialog',{name:'Edit note'})
 await edit.getByRole('button',{name:'Delete note'}).click();await edit.getByRole('button',{name:'Delete for good'}).click()
 await expect(page.getByRole('button',{name:'Edit Books to borrow'})).toHaveCount(0);expect(f.db.notebook_notes).toHaveLength(1)
})

for(const width of [390,1440])test(`trip budget tracks expenses against the budget at ${width}px`,async({page})=>{
 const f=await tools(page);await page.setViewportSize({width,height:950})
 page.on('dialog',d=>d.accept())
 await page.goto('/trips/'+tripId)
 await page.getByRole('navigation',{name:'Trip workspace'}).getByRole('button',{name:'Budget'}).click()
 await expect(page.getByRole('heading',{name:'Trip ledger'})).toBeVisible()
 await page.getByRole('button',{name:'Set a budget'}).click()
 await page.getByLabel('Budget',{exact:true}).fill('100');await page.getByLabel('Currency').fill('php');await page.getByRole('button',{name:'Save budget'}).click()
 await expect(page.getByRole('button',{name:'Change budget'})).toBeVisible()
 expect(f.db.trips[0]).toMatchObject({budget:100,currency:'PHP'})
 const form=page.getByRole('form',{name:'Add an expense'})
 await form.getByLabel('What for').fill('Ferry to Sabtang');await form.getByLabel('Amount').fill('42.5');await form.getByLabel('Kind').selectOption('transport');await form.getByRole('button',{name:'Add expense'}).click()
 await expect(page.getByRole('cell',{name:'Ferry to Sabtang',exact:true})).toBeVisible()
 await form.getByLabel('What for').fill('Guesthouse');await form.getByLabel('Amount').fill('80');await form.getByLabel('Kind').selectOption('stay');await form.getByRole('button',{name:'Add expense'}).click()
 await expect(page.getByText('Over by')).toBeVisible()
 await expect(page.locator('.tallies')).toContainText('122.50')
 await expect(page.locator('.tallies')).toContainText('22.50')
 await form.getByLabel('Amount').fill('lots');await form.getByLabel('What for').fill('Souvenirs');await form.getByRole('button',{name:'Add expense'}).click()
 await expect(form.getByRole('alert')).toContainText('Enter the amount as a number')
 await noOverflow(page);await shot(page,`budget-${width}`)
 await page.getByRole('button',{name:'Remove Guesthouse'}).click()
 await expect(page.getByText('Left',{exact:true})).toBeVisible();expect(f.db.trip_expenses).toHaveLength(1)
})
