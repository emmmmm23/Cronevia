<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue'
import api from '@/services/api.service'
import type { Trip, ItineraryItem } from '@/types'
import { loadExpenses, saveExpense, removeExpense, plannerNotesError, type ExpenseDraft } from '@/services/planner-notes.service'
import { isoDate, budgetSummary, expenseCategories, limits, money, parseAmount, parseDate, type ExpenseCategory, type TripExpense } from '@/types/planner-notes'

const props = defineProps<{ trip: Trip; items: ItineraryItem[] }>()
const emit = defineEmits<{ budget: [{ budget: number | null; currency: string }] }>()

const expenses = ref<TripExpense[]>([]), loading = ref(true), loadError = ref('')
const currency = computed(() => (props.trip.currency || 'USD').trim().toUpperCase())
const summary = computed(() => budgetSummary(props.trip.budget, expenses.value, props.items.map(i => i.cost)))
const fmt = (c: number) => money(c, currency.value)
const spentPercent = computed(() => summary.value.budgetCents
  ? Math.round(summary.value.spentCents / summary.value.budgetCents * 1000) / 10 : 0)
const nameField = ref<HTMLInputElement>()
const budgetField = ref<HTMLInputElement>()
const category = ref<ExpenseCategory | ''>('')
const entryNote = ref(false)

// Budget form
const budgetText = ref(''), currencyText = ref(''), budgetOpen = ref(false), budgetBusy = ref(false), budgetError = ref('')
function openBudget() { budgetText.value = props.trip.budget == null ? '' : String(Number(props.trip.budget)); currencyText.value = currency.value; budgetError.value = ''; budgetOpen.value = true; void nextTick(() => budgetField.value?.focus()) }
async function saveBudget() {
  const code = currencyText.value.trim().toUpperCase()
  const amount = budgetText.value.trim() ? parseAmount(budgetText.value) : null
  if (budgetText.value.trim() && amount === null) { budgetError.value = 'Enter the budget as a number, like 1500 or 1,250.50.'; return }
  if (!/^[A-Z]{3}$/.test(code)) { budgetError.value = 'Use a three-letter currency code, like PHP, USD or EUR.'; return }
  budgetBusy.value = true; budgetError.value = ''
  try { await api.put('/trips/' + props.trip.id, { budget: amount, currency: code }); emit('budget', { budget: amount, currency: code }); budgetOpen.value = false }
  catch (e) { budgetError.value = plannerNotesError(e, 'The budget') }
  finally { budgetBusy.value = false }
}

// Expense form
const blank = (): ExpenseDraft => ({ id: crypto.randomUUID(), trip_id: props.trip.id, label: '', category: 'food', amount: 0, spent_on: isoDate(new Date()), note: '' })
const draft = ref<ExpenseDraft>(blank()), amountText = ref(''), editingId = ref(''), busy = ref(false), formError = ref(''), listError = ref('')
const pendingCreate = ref(false)
function edit(e: TripExpense) { draft.value = { id: e.id, trip_id: e.trip_id, label: e.label, category: e.category, amount: e.amount, spent_on: e.spent_on, note: e.note }; amountText.value = String(e.amount); editingId.value = e.id; formError.value = ''; entryNote.value = !!e.note; pendingCreate.value = false; void nextTick(() => nameField.value?.focus()) }
function reset() { entryNote.value = false; draft.value = blank(); amountText.value = ''; editingId.value = ''; formError.value = ''; pendingCreate.value = false }
async function submit() {
  const amount = parseAmount(amountText.value)
  if (!draft.value.label.trim()) { formError.value = 'Say what the money was for.'; return }
  if (amount === null) { formError.value = 'Enter the amount as a number, like 42 or 12.50.'; return }
  busy.value = true; formError.value = ''
  const isNew = !editingId.value && !pendingCreate.value
  try {
    const saved = await saveExpense({ ...draft.value, label: draft.value.label.trim(), amount, spent_on: draft.value.spent_on || null }, isNew)
    expenses.value = [...expenses.value.filter(e => e.id !== saved.id), saved]
    reset()
    category.value = ''
  } catch (e) {
    // The insert may have landed before the response was lost; retry it as an update of the same row.
    if (isNew && /duplicate key/i.test(String((e as Error)?.message))) pendingCreate.value = true
    formError.value = plannerNotesError(e, 'This expense')
  } finally { busy.value = false }
}
async function remove(e: TripExpense) {
  if (!confirm(`Remove “${e.label}” from the ledger?`)) return
  busy.value = true; listError.value = ''
  try { await removeExpense(e.id); expenses.value = expenses.value.filter(x => x.id !== e.id); if (editingId.value === e.id) reset(); category.value = '' }
  catch (err) { listError.value = plannerNotesError(err, 'This expense', 'deleted') }
  finally { busy.value = false }
}

const ordered = computed(() => [...expenses.value].sort((a, b) => (a.spent_on || '9999').localeCompare(b.spent_on || '9999') || (a.created_at || '').localeCompare(b.created_at || '')))
const shown = computed(() => category.value ? ordered.value.filter(e => e.category === category.value) : ordered.value)
const shownCents = computed(() => shown.value.reduce((sum, e) => sum + Math.round(e.amount * 100), 0))
const label = (id: ExpenseCategory) => expenseCategories.find(c => c.id === id)!
const shortDate = (d: string | null) => d ? parseDate(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—'

async function load() {
  loading.value = true; loadError.value = ''
  try { expenses.value = await loadExpenses(props.trip.id) }
  catch (e) { loadError.value = plannerNotesError(e, 'The ledger', 'opened') }
  finally { loading.value = false }
}
onMounted(load)
</script>

<template>
  <section class="budget" aria-labelledby="budget-heading">
    <div class="budget-head">
      <h2 id="budget-heading">Trip ledger</h2>
      <button type="button" class="ink" :disabled="budgetOpen || busy" @click="openBudget">{{ summary.budgetCents === null ? 'Set a budget' : 'Change budget' }}</button>
    </div>

    <form v-if="budgetOpen" class="budget-form" @submit.prevent="saveBudget">
      <label>Budget<input ref="budgetField" v-model="budgetText" inputmode="decimal" placeholder="1,500" :disabled="budgetBusy" /></label>
      <label>Currency<input v-model="currencyText" maxlength="3" autocapitalize="characters" :disabled="budgetBusy" /></label>
      <div class="row"><button type="submit" class="ink primary" :disabled="budgetBusy">{{ budgetBusy ? 'Saving…' : 'Save budget' }}</button><button type="button" class="ink" :disabled="budgetBusy" @click="budgetOpen = false">Cancel</button></div>
      <p v-if="currencyText.trim().toUpperCase() !== currency && (expenses.length || summary.plannedCents)" class="quiet" role="status">Changing currency relabels existing amounts without converting them.</p>
      <p v-if="budgetError" role="alert" class="ledger-notice">{{ budgetError }}</p>
    </form>

    <div class="counter">
    <aside class="receipt" aria-label="Budget summary">
      <div class="tallies" :class="{ over: summary.over }" aria-live="polite">
        <p><span>Budget</span><strong>{{ summary.budgetCents === null ? 'Not set' : fmt(summary.budgetCents) }}</strong></p>
        <template v-if="!loading && !loadError">
          <p><span>Spent</span><strong>{{ fmt(summary.spentCents) }}</strong></p>
          <div v-if="summary.budgetCents" class="gauge">
            <div aria-hidden="true"><i :style="{ width: summary.ratio * 100 + '%' }"></i></div>
            <small>{{ spentPercent }}% spent</small>
          </div>
          <p v-if="summary.remainingCents !== null" class="balance">
            <span>{{ summary.over ? 'Over by' : 'Left' }}</span><strong>{{ fmt(Math.abs(summary.remainingCents)) }}</strong>
          </p>
        </template>
        <p v-if="summary.plannedCents" class="planned"><span>Planned in the itinerary</span><strong>{{ fmt(summary.plannedCents) }}</strong></p>
      </div>
      <div v-if="summary.byCategory.length" class="lines" role="group" aria-label="Filter expenses by category">
        <h3>Spending by category</h3>
        <button v-for="c in summary.byCategory" :key="c.id" type="button" :aria-pressed="category === c.id" @click="category = category === c.id ? '' : c.id">
          <span>{{ c.label }}</span><strong>{{ fmt(c.cents) }}</strong>
          <i aria-hidden="true" :style="{width: c.cents / summary.spentCents * 100 + '%'}"></i>
        </button>
      </div>
    </aside>

    <div class="sheet">
      <form class="entry" :aria-label="editingId ? 'Edit expense' : 'Add an expense'" @submit.prevent="submit">
        <h3>{{ editingId ? 'Edit expense' : 'Add an expense' }} <span>{{ currency }}</span></h3>
        <label class="what">What for<input ref="nameField" v-model="draft.label" :maxlength="limits.expenseLabel" placeholder="Ferry to the island" :disabled="busy" /></label>
        <label>Amount<input v-model="amountText" inputmode="decimal" placeholder="0.00" :disabled="busy" /></label>
        <label>Kind<select v-model="draft.category" :disabled="busy"><option v-for="c in expenseCategories" :key="c.id" :value="c.id">{{ c.label }}</option></select></label>
        <label>Date<input v-model="draft.spent_on" type="date" :disabled="busy" /></label>
        <details :open="entryNote" @toggle="entryNote = ($event.target as HTMLDetailsElement).open">
          <summary>{{ draft.note ? 'Expense note' : 'Add a note' }}</summary>
          <textarea v-model="draft.note" aria-label="Expense note" rows="2" :maxlength="limits.expenseNote" :disabled="busy" placeholder="Booking reference or receipt details"></textarea>
        </details>
        <div class="row"><button type="submit" class="ink primary" :disabled="busy || loading || !!loadError || budgetBusy">{{ busy ? 'Saving…' : editingId ? 'Save expense' : 'Add expense' }}</button><button v-if="editingId" type="button" class="ink" :disabled="busy" @click="reset">Cancel</button></div>
        <p v-if="formError" role="alert" class="ledger-notice">{{ formError }}</p>
      </form>

      <p v-if="loading" role="status" class="quiet">Opening the ledger…</p>
      <p v-else-if="loadError" role="alert" class="ledger-notice">{{ loadError }} <button type="button" class="ink" @click="load">Try again</button></p>
      <p v-else-if="!expenses.length" class="quiet">Nothing spent yet. Add tickets, meals and stays as you go, and the ledger keeps the total.</p>
      <template v-else>
      <div class="list-head">
        <h3>{{ category ? label(category).label : 'Expenses' }} <span>{{ shown.length }}</span></h3>
        <button v-if="category" type="button" class="ink" @click="category = ''">Show all</button>
      </div>
      <table class="ledger">
        <caption class="sr-only">Expenses for {{ trip.title }}</caption>
        <thead><tr><th scope="col">Date</th><th scope="col">Item</th><th scope="col" class="kind">Kind</th><th scope="col" class="num">Amount</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
        <tbody>
          <tr v-for="e in shown" :key="e.id" :class="{ editing: e.id === editingId }">
            <td class="date">{{ shortDate(e.spent_on) }}</td>
            <td class="item">{{ e.label }}<small v-if="e.note">{{ e.note }}</small></td>
            <td class="kind"><span aria-hidden="true">{{ label(e.category).mark }}</span> {{ label(e.category).label }}</td>
            <td class="num">{{ fmt(Math.round(e.amount * 100)) }}</td>
            <td class="acts"><button type="button" :disabled="busy" :aria-label="`Edit ${e.label}`" @click="edit(e)">Edit</button><button type="button" :disabled="busy" :aria-label="`Remove ${e.label}`" @click="remove(e)">×</button></td>
          </tr>
        </tbody>
        <tfoot><tr><th scope="row" colspan="3">{{ category ? 'Subtotal' : 'Total' }}</th><td class="num total">{{ fmt(shownCents) }}</td><td></td></tr></tfoot>
      </table>
      </template>
      <p v-if="listError" role="alert" class="ledger-notice">{{ listError }}</p>
    </div>
    </div>
  </section>
</template>

<style scoped>
.budget{
  --teal:light-dark(#205d56,#9edcd1);
  --clay:light-dark(#973d28,#ffb39a);
  --muted:light-dark(#675a4e,#cebead);
  --edge:light-dark(#b99c785c,#f3d3a443);
  --card:light-dark(var(--vintage-card,#fffdf8),#27241e);
  container-type:inline-size;
  color:light-dark(#392f29,#f7efdf);
  font:14px/1.5 Inter,system-ui,sans-serif;
  overflow-wrap:anywhere;
  font-variant-numeric:tabular-nums;
}
.budget-head,.list-head,.row,.tallies p,.lines button,.gauge{
  display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap
}
.budget-head{margin-bottom:16px}
h2,h3{margin:0;font:600 24px/1.2 'Crimson Text', Georgia,serif;letter-spacing:-.02em}
.budget-head h2{font-size:32px}
h3 span{font:600 12px/1.5 Inter,system-ui,sans-serif;color:var(--muted);vertical-align:middle;letter-spacing:.06em;margin-left:5px}
button,summary{cursor:pointer;min-height:44px;color:var(--teal);font:600 14px/1.4 Inter,system-ui,sans-serif}
button{background:transparent;border:0}
.ink{padding:8px 14px;border:1px solid var(--edge);border-radius:8px;background:var(--card)}
.ink.primary{background:#245e58;color:#fffdf6;border-color:#245e58}
button:enabled:hover,summary:hover{text-decoration:underline;text-underline-offset:3px}
button:disabled{opacity:.5;cursor:default}
.row{justify-content:flex-start}
.counter{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;align-items:start}
.receipt,.sheet,.budget-form{min-width:0;background:var(--card);border:1px solid var(--edge);border-radius:10px;padding:clamp(14px,2cqi,24px)}
.receipt{border-top:5px solid var(--teal);background-image:repeating-linear-gradient(0deg,transparent 0 27px,#a983580e 27px 28px)}
.tallies{display:grid;gap:10px}
.tallies p{margin:0;color:var(--muted)}
.tallies strong{color:light-dark(#382c23,#fff4dd)}
.gauge{color:var(--teal)}
.gauge div{flex:1;min-width:60px;background:#9279572e;border-radius:6px;overflow:hidden}
.gauge i,.lines i{display:block;background:currentColor;height:8px;border-radius:6px}
.tallies .balance{border-top:1px dashed var(--edge);padding-top:10px;font-weight:600}
.tallies .balance,.tallies .balance strong{color:var(--teal)}
.balance strong{font:600 27px/1.2 'Crimson Text',Georgia,serif}
.over :is(.balance,.balance strong,.gauge){color:var(--clay)}
.tallies .planned{font-size:13px}
.lines{border-top:1px dashed var(--edge);margin-top:14px;padding-top:14px}
.lines h3{font-size:20px;margin-bottom:8px}
.lines button{position:relative;width:100%;min-height:46px;font-size:13px;padding:9px 6px;color:inherit;text-align:left}
.lines button[aria-pressed=true]{background:#c37d5820;color:var(--clay);border-radius:5px}
.lines i{position:absolute;bottom:0;left:0;background:var(--clay);height:3px}
.entry,.budget-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:end}
.budget-form{margin-bottom:16px}
label{display:grid;min-width:0;gap:5px;font-size:13px;font-weight:600}
input,select,textarea{min-height:44px;min-width:0;max-width:100%;width:100%;padding:8px 10px;box-sizing:border-box;border:1px solid light-dark(#b5a184,#867457);border-radius:7px;background:light-dark(#fffdf8,#1d1a16);color:inherit;font:400 16px/1.4 Inter,system-ui,sans-serif}
textarea{resize:vertical}
.entry :is(h3,.what),.budget-form .row,.quiet,.ledger-notice{grid-column:1/-1}
.entry details{align-self:start}
.entry details[open]{grid-column:1/-1}
summary{padding:12px 0;font-size:13px}
.entry .row{justify-content:flex-end}
.entry details[open]+.row{grid-column:1/-1}
.list-head,.quiet{margin:20px 0 8px;border-top:1px dashed var(--edge);padding-top:16px}
.quiet{color:var(--muted);font-size:14px}
.ledger{width:100%;border-collapse:collapse;font-size:14px}
.ledger th,.ledger td{padding:7px 4px;border-bottom:1px solid var(--edge);text-align:left}
.ledger th{font-size:12px;font-weight:600;color:var(--muted)}
.ledger .date,.ledger .kind,.item small{color:var(--muted);font-size:13px}
.item small{display:block;white-space:pre-wrap}
.ledger .num,.ledger .acts{text-align:right}
.ledger .num{font-weight:600}
.ledger .acts{white-space:nowrap}
.acts button{min-width:44px}
.acts button:last-child{color:var(--clay);font-size:20px}
.ledger .editing{background:#c89f6426}
.ledger tfoot :is(th,td){border:none;font-size:16px;color:var(--teal)}
.ledger-notice{padding:10px 12px;background:#c07e5220;border-left:3px solid var(--clay)}
.budget :is(button,input,select,summary,textarea):focus-visible{outline:2px solid var(--teal);outline-offset:2px}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@container (min-width:840px){
 .counter{grid-template-columns:minmax(254px,31%) minmax(0,1fr);gap:24px}
 .budget-form{grid-template-columns:1fr 1fr auto}
 .budget-form .row{grid-column:auto}
}
@container (max-width:839px){
 .receipt:has(.lines){display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}
 .lines{border:0;border-left:1px dashed var(--edge);margin:0;padding:0 0 0 16px}
}
@container (max-width:620px){
 .receipt:has(.lines){display:block}
 .lines{border:0;border-top:1px dashed var(--edge);margin:12px 0 0;padding:12px 0 0}
 .entry,.budget-form{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
 .entry label:last-of-type,.entry .row{grid-column:1/-1}
 .entry .ink.primary{flex:1}
 .ledger thead{position:absolute;clip:rect(0 0 0 0);width:1px;height:1px;overflow:hidden}
 .ledger tbody tr,.ledger tfoot tr{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:4px 8px;border-top:1px solid var(--edge);padding:8px 0}
 .ledger :is(th,td){padding:0;border:0}
 .ledger .item{grid-area:1/1/2/3;font-weight:600}
 .ledger .date{grid-area:2/1}.ledger .kind{grid-area:3/1}
 .ledger tbody .num{grid-area:2/2;max-width:42cqi}
 .ledger .acts{grid-area:3/2}
}
@container (max-width:370px){
 .entry,.budget-form{grid-template-columns:minmax(0,1fr)}
 .entry .ink.primary{flex:auto}
}
</style>
