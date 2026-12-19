import assert from 'node:assert/strict'
// Weekly planner, notes board and trip expenses: ownership, shape limits and account gates.
export async function testPlannerNotes(db,asUser,alice,bob,admin){
 const rejected=(sql,params=[])=>assert.rejects(()=>db.query(sql,params))
 const days=JSON.stringify([[{id:'a',text:'Post the letters',done:false}],[],[],[],[],[],[]])
 await asUser(alice)
 const aliceTrip=(await db.query(`INSERT INTO trips(title,slug) VALUES('Expense trip','expense-trip') RETURNING id`)).rows[0].id
 await asUser(bob)
 const bobTrip=(await db.query(`INSERT INTO trips(title,slug) VALUES('Bob expense trip','bob-expense-trip') RETURNING id`)).rows[0].id

 // Planner: one Monday-anchored spread per owner, upserted in place.
 await asUser(alice)
 await db.query(`INSERT INTO planner_weeks(week_start,focus,days,goals) VALUES('2026-12-14','Slow week',$1,'[]')`,[days])
 await db.query(`INSERT INTO planner_weeks(week_start,focus,days) VALUES('2026-12-14','Slower week',$1) ON CONFLICT(user_id,week_start) DO UPDATE SET focus=excluded.focus`,[days])
 const week=(await db.query(`SELECT * FROM planner_weeks`)).rows
 assert.equal(week.length,1);assert.equal(week[0].focus,'Slower week');assert.equal(week[0].user_id,alice)
 await rejected(`INSERT INTO planner_weeks(week_start,days) VALUES('2026-12-15',$1)`,[days])
 await rejected(`INSERT INTO planner_weeks(week_start,days) VALUES('2026-12-21','[[],[]]')`)
 await rejected(`INSERT INTO planner_weeks(week_start,days,goals) VALUES('2026-12-21',$1,$2)`,[days,JSON.stringify(Array(21).fill('x'))])
 await rejected(`INSERT INTO planner_weeks(week_start,days) VALUES('2026-12-21',$1)`,[JSON.stringify([[{text:'x'.repeat(61000)}],[],[],[],[],[],[]])])
 await rejected(`INSERT INTO planner_weeks(user_id,week_start,days) VALUES($1,'2026-12-21',$2)`,[bob,days])

 // Notes: owner-only, bounded styles and colours, at least a title or body.
 const note=(await db.query(`INSERT INTO notebook_notes(title,body,style,color,tags) VALUES('Gift ideas','A pressed-flower bookmark','sticky','rose','{gifts}') RETURNING *`)).rows[0]
 assert.equal(note.user_id,alice)
 await rejected(`INSERT INTO notebook_notes(title,body) VALUES(' ',' ')`)
 await rejected(`INSERT INTO notebook_notes(title,style) VALUES('Odd','poster')`)
 await rejected(`INSERT INTO notebook_notes(title,color) VALUES('Odd','neon')`)
 await rejected(`INSERT INTO notebook_notes(title,tags) VALUES('Many',$1)`,[Array.from({length:11},(_,n)=>'t'+n)])
 const before=note.updated_at
 await db.query(`UPDATE notebook_notes SET pinned=true WHERE id=$1`,[note.id])

 // Expenses: only under a trip the author owns.
 const budget=(await db.query(`UPDATE trips SET budget=250.75,currency='PHP' WHERE id=$1 RETURNING budget,currency`,[aliceTrip])).rows[0]
 assert.equal(Number(budget.budget),250.75);assert.equal(budget.currency,'PHP')
 await db.query(`INSERT INTO trip_expenses(trip_id,label,category,amount,spent_on) VALUES($1,'Ferry tickets','transport',42.50,'2026-12-14')`,[aliceTrip])
 await rejected(`INSERT INTO trip_expenses(trip_id,label,amount) VALUES($1,'Forged','5')`,[bobTrip])
 await rejected(`INSERT INTO trip_expenses(trip_id,label,amount) VALUES($1,'Negative','-1')`,[aliceTrip])
 await rejected(`INSERT INTO trip_expenses(trip_id,label,category,amount) VALUES($1,'Odd','casino','1')`,[aliceTrip])
 await rejected(`INSERT INTO trip_expenses(trip_id,label,amount) VALUES($1,' ','1')`,[aliceTrip])

 // Another account sees and changes nothing.
 await asUser(bob)
 for(const t of ['planner_weeks','notebook_notes','trip_expenses'])assert.equal((await db.query(`SELECT * FROM ${t}`)).rows.length,0,t)
 assert.equal((await db.query(`UPDATE notebook_notes SET title='Mine now' WHERE id=$1 RETURNING id`,[note.id])).rows.length,0)
 assert.equal((await db.query(`DELETE FROM trip_expenses RETURNING id`)).rows.length,0)
 await asUser(alice)
 const pinned=(await db.query(`SELECT * FROM notebook_notes WHERE id=$1`,[note.id])).rows[0]
 assert.equal(pinned.title,'Gift ideas');assert.equal(pinned.pinned,true);assert.ok(pinned.updated_at>=before)
 // Moving an expense to someone else's trip is refused.
 await rejected(`UPDATE trip_expenses SET trip_id=$1`,[bobTrip])
 // A deleted trip's expenses are no longer reachable.
 await db.query(`UPDATE trips SET deleted_at=now() WHERE id=$1`,[aliceTrip])
 assert.equal((await db.query(`SELECT * FROM trip_expenses`)).rows.length,0)
 await db.query(`UPDATE trips SET deleted_at=NULL WHERE id=$1`,[aliceTrip])
 assert.equal((await db.query(`SELECT * FROM trip_expenses`)).rows.length,1)

 // Suspended accounts and anonymous visitors are locked out.
 await asUser(admin);await db.query(`UPDATE profiles SET account_status='suspended' WHERE user_id=$1`,[alice])
 await asUser(alice)
 for(const t of ['planner_weeks','notebook_notes','trip_expenses'])assert.equal((await db.query(`SELECT * FROM ${t}`)).rows.length,0,t)
 await rejected(`INSERT INTO notebook_notes(title) VALUES('While suspended')`)
 await db.exec('RESET ROLE');await db.query(`SELECT set_config('request.jwt.claim.sub','',false)`);await db.query(`UPDATE profiles SET account_status='active' WHERE user_id=$1`,[alice])
 await db.exec('RESET ROLE; SET ROLE anon')
 for(const t of ['planner_weeks','notebook_notes','trip_expenses'])await rejected(`SELECT * FROM ${t}`)

 // Clean up so later suites see the same fixtures as before.
 await asUser(alice)
 await db.query(`DELETE FROM notebook_notes`);await db.query(`DELETE FROM planner_weeks`);await db.query(`DELETE FROM trip_expenses`)
 await db.query(`DELETE FROM trips WHERE id=$1`,[aliceTrip])
 await asUser(bob);await db.query(`DELETE FROM trips WHERE id=$1`,[bobTrip])
 await asUser(alice)
 console.log('PASS: planner weeks, notes and trip expenses are owner-only, shape-checked, trip-scoped, suspension-gated and closed to anonymous visitors.')
}
