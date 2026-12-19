<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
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
// The gauge prints like a till would: twelve cells, filled as the budget is spent.
const gaugeText = computed(() => { const n = Math.min(12, Math.round(summary.value.ratio * 12)); return `[${'█'.repeat(n)}${'·'.repeat(12 - n)}] ${Math.round(summary.value.ratio * 100)}%` })

// Budget form
const budgetText = ref(''), currencyText = ref(''), budgetOpen = ref(false), budgetBusy = ref(false), budgetError = ref('')
function openBudget() { budgetText.value = props.trip.budget == null ? '' : String(Number(props.trip.budget)); currencyText.value = currency.value; budgetError.value = ''; budgetOpen.value = true }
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
function edit(e: TripExpense) { draft.value = { id: e.id, trip_id: e.trip_id, label: e.label, category: e.category, amount: e.amount, spent_on: e.spent_on, note: e.note }; amountText.value = String(e.amount); editingId.value = e.id; formError.value = '' }
function reset() { draft.value = blank(); amountText.value = ''; editingId.value = ''; formError.value = ''; pendingCreate.value = false }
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
  } catch (e) {
    // The insert may have landed before the response was lost; retry it as an update of the same row.
    if (isNew && /duplicate key/i.test(String((e as Error)?.message))) pendingCreate.value = true
    formError.value = plannerNotesError(e, 'This expense')
  } finally { busy.value = false }
}
async function remove(e: TripExpense) {
  if (!confirm(`Remove “${e.label}” from the ledger?`)) return
  listError.value = ''
  try { await removeExpense(e.id); expenses.value = expenses.value.filter(x => x.id !== e.id); if (editingId.value === e.id) reset() }
  catch (err) { listError.value = plannerNotesError(err, 'This expense', 'deleted') }
}

const ordered = computed(() => [...expenses.value].sort((a, b) => (a.spent_on || '9999').localeCompare(b.spent_on || '9999') || (a.created_at || '').localeCompare(b.created_at || '')))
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
      <button type="button" class="ink" @click="openBudget">{{ summary.budgetCents === null ? 'Set a budget' : 'Change budget' }}</button>
    </div>

    <form v-if="budgetOpen" class="budget-form" @submit.prevent="saveBudget">
      <label>Budget<input v-model="budgetText" inputmode="decimal" placeholder="1,500" :disabled="budgetBusy" /></label>
      <label>Currency<input v-model="currencyText" maxlength="3" autocapitalize="characters" :disabled="budgetBusy" /></label>
      <div class="row"><button type="submit" class="ink primary" :disabled="budgetBusy">{{ budgetBusy ? 'Saving…' : 'Save budget' }}</button><button type="button" class="ink" :disabled="budgetBusy" @click="budgetOpen = false">Cancel</button></div>
      <p v-if="budgetError" role="alert" class="ledger-notice">{{ budgetError }}</p>
    </form>

    <div class="counter">
    <div class="receipt-wrap">
      <div class="receipt">
        <p class="shop" aria-hidden="true">Cronevia<br><small>travel ledger · no. {{ trip.id.slice(0, 6).toUpperCase() }}</small></p>
        <p class="trip-name">{{ trip.title }}</p>
        <ul v-if="summary.byCategory.length" class="lines" aria-label="Spending by category">
          <li v-for="c in summary.byCategory" :key="c.id"><span>{{ c.label }}</span><i aria-hidden="true"></i><strong>{{ fmt(c.cents) }}</strong></li>
        </ul>
        <p v-else class="lines-empty">No items rung up yet.</p>
        <div class="tallies">
          <p><span>Budget</span><i aria-hidden="true"></i><strong>{{ summary.budgetCents === null ? 'Not set' : fmt(summary.budgetCents) }}</strong></p>
          <p><span>Spent</span><i aria-hidden="true"></i><strong>{{ fmt(summary.spentCents) }}</strong></p>
          <p class="bottom-line" :class="{ over: summary.over }"><span>{{ summary.over ? 'Over by' : 'Left' }}</span><i aria-hidden="true"></i><strong>{{ summary.remainingCents === null ? '—' : fmt(Math.abs(summary.remainingCents)) }}</strong></p>
          <p v-if="summary.plannedCents" class="planned"><span>Planned in the itinerary</span><i aria-hidden="true"></i><strong>{{ fmt(summary.plannedCents) }}</strong></p>
        </div>
        <p v-if="summary.budgetCents" class="gauge" role="img" :aria-label="`${Math.round(summary.ratio * 100)} percent of the budget spent`"><span aria-hidden="true">{{ gaugeText }}</span></p>
        <p class="thanks" aria-hidden="true">Keep this slip<br>for your records</p>
        <span class="barcode" aria-hidden="true"></span>
        <span v-if="summary.over" class="stamp" aria-hidden="true">Over<br>budget</span>
      </div>
    </div>

    <div class="sheet">
      <form class="entry" :aria-label="editingId ? 'Edit expense' : 'Add an expense'" @submit.prevent="submit">
        <label class="what">What for<input v-model="draft.label" :maxlength="limits.expenseLabel" placeholder="Ferry to the island" :disabled="busy" /></label>
        <label>Amount<input v-model="amountText" inputmode="decimal" placeholder="0.00" :disabled="busy" /></label>
        <label>Kind<select v-model="draft.category" :disabled="busy"><option v-for="c in expenseCategories" :key="c.id" :value="c.id">{{ c.label }}</option></select></label>
        <label>Date<input v-model="draft.spent_on" type="date" :min="trip.start_date || undefined" :disabled="busy" /></label>
        <div class="row"><button type="submit" class="ink primary" :disabled="busy">{{ busy ? 'Saving…' : editingId ? 'Save expense' : 'Add expense' }}</button><button v-if="editingId" type="button" class="ink" :disabled="busy" @click="reset">Cancel</button></div>
        <p v-if="formError" role="alert" class="ledger-notice">{{ formError }}</p>
      </form>

      <p v-if="loading" role="status" class="quiet">Opening the ledger…</p>
      <p v-else-if="loadError" role="alert" class="ledger-notice">{{ loadError }} <button type="button" class="ink" @click="load">Try again</button></p>
      <p v-else-if="!expenses.length" class="quiet">Nothing spent yet. Add tickets, meals and stays as you go, and the ledger keeps the total.</p>
      <table v-else class="ledger">
        <caption class="sr-only">Expenses for {{ trip.title }}</caption>
        <thead><tr><th scope="col">Date</th><th scope="col">Item</th><th scope="col" class="kind">Kind</th><th scope="col" class="num">Amount</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
        <tbody>
          <tr v-for="e in ordered" :key="e.id" :class="{ editing: e.id === editingId }">
            <td class="date">{{ shortDate(e.spent_on) }}</td>
            <td class="item">{{ e.label }}</td>
            <td class="kind"><span aria-hidden="true">{{ label(e.category).mark }}</span> {{ label(e.category).label }}</td>
            <td class="num">{{ fmt(Math.round(e.amount * 100)) }}</td>
            <td class="acts"><button type="button" :aria-label="`Edit ${e.label}`" @click="edit(e)">Edit</button><button type="button" :aria-label="`Remove ${e.label}`" @click="remove(e)">×</button></td>
          </tr>
        </tbody>
        <tfoot><tr><th scope="row" colspan="3">Total</th><td class="num total">{{ fmt(summary.spentCents) }}</td><td></td></tr></tfoot>
      </table>
      <p v-if="listError" role="alert" class="ledger-notice">{{ listError }}</p>
    </div>
    </div>
  </section>
</template>

<style scoped>
.budget{color:#1f2a44}
.budget-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:12px}
.budget-head h2{margin:0;font:400 32px/1.1 'IM Fell English',Georgia,serif;letter-spacing:0;color:#493020}
.ink{min-height:44px;padding:8px 14px;border:1px solid #c3ab85;background:#fdfaf5;color:#7b0323;border-radius:2px;font:500 15px 'Crimson Text',Georgia,serif;cursor:pointer}
.ink.primary{background:#3f6b52;border-color:#3f6b52;color:#fdfaf5}
.ink:disabled{opacity:.5;cursor:default}
.row{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}
.budget-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;align-items:end;padding:14px;margin-bottom:16px;background:#f5ebdd;border:1px dashed #c3ab85}
label{display:grid;gap:4px;font:15px 'Crimson Text',Georgia,serif;color:#493020}
input,select{width:100%;min-width:0;min-height:44px;border:1px solid #c3ab85;background:#fffdf3;padding:8px 10px;font:16px 'Crimson Text',Georgia,serif;color:#1f2a44;border-radius:2px}
/* The summary prints as a till receipt, torn off the roll. */
.counter{display:grid;gap:24px;align-items:start}
.receipt-wrap{filter:drop-shadow(0 3px 4px #3b291b33);max-width:340px;width:100%;justify-self:center;color-scheme:light}
.receipt{position:relative;padding:22px 20px 34px;background:#fbf8f1;background-image:linear-gradient(90deg,#00000006,transparent 12%,transparent 88%,#00000006);font:14px/1.5 'Courier Prime','Courier New',monospace;color:#2b2b2b;--tear:10px;-webkit-mask:linear-gradient(#000 0 0) top/100% calc(100% - var(--tear)) no-repeat,conic-gradient(from -45deg at bottom,#0000,#000 1deg 89deg,#0000 90deg) bottom/calc(var(--tear)*2) var(--tear) repeat-x;mask:linear-gradient(#000 0 0) top/100% calc(100% - var(--tear)) no-repeat,conic-gradient(from -45deg at bottom,#0000,#000 1deg 89deg,#0000 90deg) bottom/calc(var(--tear)*2) var(--tear) repeat-x}
.shop{margin:0;text-align:center;font:700 20px/1.1 'Courier Prime','Courier New',monospace;letter-spacing:.2em;text-transform:uppercase}
.shop small{font:400 11px 'Courier Prime','Courier New',monospace;letter-spacing:.08em;text-transform:none}
.trip-name{margin:12px 0 0;padding:8px 0;border-block:1px dashed #2b2b2b;text-align:center;font-weight:700;overflow-wrap:anywhere}
.lines{list-style:none;margin:0;padding:10px 0;border-bottom:1px dashed #2b2b2b}
.lines-empty{margin:0;padding:10px 0;border-bottom:1px dashed #2b2b2b;font-style:italic;color:#6b6b6b}
.lines li,.tallies p{display:flex;align-items:baseline;gap:6px;margin:0}
.lines i,.tallies i{flex:1;min-width:12px;border-bottom:1.5px dotted #2b2b2b88;transform:translateY(-4px)}
.lines strong,.tallies strong{font-weight:400;white-space:nowrap;font-variant-numeric:tabular-nums}
.tallies{padding:10px 0;border-bottom:1px dashed #2b2b2b}
.tallies span{text-transform:uppercase;letter-spacing:.04em}
.tallies .bottom-line{margin-top:6px;padding-top:6px;border-top:1px solid #2b2b2b;font-size:17px;font-weight:700}
.tallies .bottom-line strong{font-weight:700}
.tallies .over{color:#9b1c1c}
.tallies .planned{margin-top:6px;font-size:12px;color:#6b6b6b}
.tallies .planned span{text-transform:none;letter-spacing:0}
.gauge{margin:10px 0 0;text-align:center;font-size:13px;letter-spacing:.02em;white-space:nowrap}
.thanks{margin:14px 0 8px;text-align:center;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#6b6b6b}
.barcode{display:block;height:34px;margin:0 18px;background:repeating-linear-gradient(90deg,#2b2b2b 0 2px,transparent 2px 4px,#2b2b2b 4px 5px,transparent 5px 8px,#2b2b2b 8px 11px,transparent 11px 12px,#2b2b2b 12px 13px,transparent 13px 16px)}
.stamp{position:absolute;right:14px;bottom:52px;padding:6px 12px;border:3px double #b3261e;border-radius:4px;color:#b3261e;font:700 22px/1 'Courier Prime','Courier New',monospace;letter-spacing:.12em;text-transform:uppercase;text-align:center;transform:rotate(-14deg);opacity:.82;mix-blend-mode:multiply;mask:radial-gradient(circle at 30% 40%,#000 55%,#0008 70%,#000 85%);pointer-events:none;animation:thump .35s cubic-bezier(.3,1.6,.6,1) both}
@keyframes thump{from{transform:rotate(-14deg) scale(1.7);opacity:0}to{transform:rotate(-14deg) scale(1);opacity:.82}}
@media(prefers-reduced-motion:reduce){.stamp{animation:none}}
@media(min-width:900px){.counter{grid-template-columns:300px minmax(0,1fr)}.receipt-wrap{transform:rotate(-1.2deg);margin-top:6px}}

/* Green-ruled accounting paper. */
.sheet{background:#f4f7ee;border:1px solid #b9c9b0;padding:16px;color-scheme:light}
.entry{display:grid;gap:10px;grid-template-columns:1fr 1fr;padding-bottom:14px;margin-bottom:6px;border-bottom:2px solid #3f6b52}
.entry .what{grid-column:1/-1}
.entry .row{grid-column:1/-1}
.ledger{width:100%;border-collapse:collapse;font:16px 'Crimson Text',Georgia,serif;font-variant-numeric:lining-nums}
.ledger th{font:600 14px 'Crimson Text',Georgia,serif;text-align:left;color:#3f6b52;padding:8px 6px;border-bottom:1px solid #3f6b52}
.ledger td{padding:8px 6px;border-bottom:1px solid #3f6b5233;vertical-align:top}
.ledger .item{overflow-wrap:anywhere}
.ledger .date{white-space:nowrap;color:#5b6b5f;font-style:italic}
.ledger .num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.ledger .kind{color:#5b6b5f}
.ledger tr.editing td{background:#e3ead7}
.ledger tfoot th{border:0;padding-top:12px;font:400 18px 'IM Fell English',Georgia,serif;color:#1f2a44}
.ledger .total{padding-top:12px;font-weight:600;border-bottom:3px double #1f2a44}
.acts{white-space:nowrap;text-align:right}
.acts button{min-width:36px;min-height:36px;border:0;background:transparent;color:#7b0323;font:15px 'Crimson Text',Georgia,serif;cursor:pointer}
.quiet{font:italic 16px/1.6 'Crimson Text',Georgia,serif;color:#5b6b5f;margin:12px 0}
.ledger-notice{grid-column:1/-1;margin:0;padding:10px 12px;background:#fdfaf5;border-left:3px solid #c99a2e;font:15px/1.5 'Crimson Text',Georgia,serif}
.budget :is(button,input,select):focus-visible{outline:2px solid #2f4b7c;outline-offset:2px}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media(min-width:760px){.entry{grid-template-columns:2fr 1fr 1fr 1fr auto;align-items:end}.entry .what{grid-column:auto}.entry .row{grid-column:auto}}
@media(max-width:560px){.ledger .kind{display:none}.sheet{padding:12px 10px}}
</style>
