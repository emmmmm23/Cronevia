import assert from 'node:assert/strict'
import {createHash,randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
// Replays the exploits from the December 2026 security review.
export async function testSecurityHardening(db,asUser){
 const migration=await readFile(new URL('../../supabase/migrations/20261222000001_security_hardening.sql',import.meta.url),'utf8')
 await db.exec('RESET ROLE');await db.exec(migration) // Safe to repeat.
 const digest=value=>createHash('sha256').update(value).digest('hex')
 const one=async(sql,params=[])=>Object.values((await db.query(sql,params)).rows[0])[0]
 const layout=id=>({version:1,pages:[{id:'page-left',elements:[{id:'x',type:'sticker',assetId:id,x:.5,y:.5,width:.3,aspectRatio:1,rotation:0,zIndex:1,frame:'plain'}]},{id:'page-right',elements:[]}]})
 const [owner,viewer,editor]=[randomUUID(),randomUUID(),randomUUID()]
 for(const id of [owner,viewer,editor])await db.query('INSERT INTO auth.users(id,email) VALUES($1,$2)',[id,id+'@example.test'])
 const sticker=async user=>{const id=randomUUID();await db.query(`INSERT INTO sticker_assets(id,user_id,storage_path,width,height,mime_type) VALUES($1,$2,$3,1,1,'image/png')`,[id,user,user+'/s.png']);return id}
 const create=(id,details,journal=null)=>db.query('SELECT save_journal_entry($1,null,$2,$3)',[id,JSON.stringify(details),journal])
 const update=async(id,details)=>db.query('SELECT save_journal_entry($1,$2,$3)',[id,await one('SELECT version FROM journal_entries WHERE id=$1',[id]),JSON.stringify(details)])

 await asUser(owner)
 const journal=await one('SELECT (ensure_my_journal()).id'),ownerSticker=await sticker(owner),shared=randomUUID()
 await create(shared,{title:'Shared',content:'',visibility:'friends',scrapbook_layout:layout(ownerSticker)})
 const invite=async role=>{const made=await one('SELECT create_journal_invite($1,$2)',[journal,role]),claim=digest(randomUUID());await db.query('SELECT exchange_journal_invite($1,$2)',[digest(made.token),claim]);return [claim,made.id]}
 const viewerInvite=await invite('viewer'),spare=await invite('editor'),editorInvite=await invite('editor')
 const accept=claim=>one('SELECT accept_journal_invite($1,$2)',claim)

 // A viewer cannot keep the owner's private sticker by placing it in their own entry.
 await asUser(viewer);await accept(viewerInvite)
 assert.equal((await db.query('SELECT 1 FROM journal_entries WHERE id=$1',[shared])).rows.length,1)
 const copy=randomUUID();await create(copy,{title:'Mine',content:''})
 await assert.rejects(()=>update(copy,{scrapbook_layout:layout(ownerSticker)}),/must belong to the record owner/)

 // Collaboration still works: an editor adds their own sticker and the owner can save that page again.
 await asUser(editor);await accept(editorInvite)
 const editorSticker=await sticker(editor),page=randomUUID()
 await create(page,{title:'Together',content:''},journal)
 await update(page,{scrapbook_layout:layout(editorSticker)})
 await asUser(owner);await update(page,{title:'Saved again',scrapbook_layout:layout(editorSticker)})

 // A removed member cannot return on a spare invitation.
 await db.query(`SELECT manage_journal_sharing($1,'remove',$2)`,[journal,viewer])
 await asUser(viewer)
 const retry=await accept(spare).catch(error=>({status:error.message}))
 assert.ok(!['accepted','member'].includes(retry.status),'removed member rejoined: '+retry.status)
 assert.equal((await db.query('SELECT 1 FROM journal_entries WHERE id=$1',[shared])).rows.length,0)

 // Letters: capped queue, no backdating, normal rescheduling allowed.
 const letters=n=>db.query(`INSERT INTO future_letters(subject,body,scheduled_for) SELECT 'x','x',now()+interval '1 day' FROM generate_series(1,$1::int)`,[n])
 await letters(50);await assert.rejects(()=>letters(1),/Too many pending/)
 await assert.rejects(()=>db.query(`UPDATE future_letters SET scheduled_for='2000-01-01'`),/future delivery date/)
 await db.query(`UPDATE future_letters SET scheduled_for=now()+interval '2 days'`)
 await assert.rejects(()=>db.query(`SELECT create_capsule('Big',$1,'2099-01-01')`,['x'.repeat(50001)]),/time_capsules_message_length/)
 await assert.rejects(()=>db.query('SELECT handle_new_user()'),/permission denied/)

 // New accounts still bootstrap, and a collaborator's account can be deleted.
 await db.exec('RESET ROLE')
 assert.equal(await one('SELECT count(*)::int FROM profiles WHERE user_id=$1',[editor]),1)
 await assert.rejects(()=>db.query('DELETE FROM sticker_assets WHERE id=$1',[editorSticker]),/Remove saved scrapbook placements/)
 for(const id of [editor,viewer,owner])await db.query('DELETE FROM auth.users WHERE id=$1',[id])
 console.log('PASS: security review exploits stay closed (sticker capture, spare-invite rejoin, letter queue abuse, oversized text, trigger RPCs); collaboration and account deletion still work.')
}
