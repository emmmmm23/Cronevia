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

    <div class="tallies">
      <p><span>Budget</span><strong>{{ summary.budgetCents === null ? 'Not set' : fmt(summary.budgetCents) }}</strong></p>
      <p><span>Spent</span><strong>{{ fmt(summary.spentCents) }}</strong></p>
      <p :class="{ over: summary.over }"><span>{{ summary.over ? 'Over by' : 'Left' }}</span><strong>{{ summary.remainingCents === null ? '—' : fmt(Math.abs(summary.remainingCents)) }}</strong></p>
      <p v-if="summary.plannedCents" class="planned"><span>Planned in the itinerary</span><strong>{{ fmt(summary.plannedCents) }}</strong></p>
    </div>
    <div v-if="summary.budgetCents" class="gauge" role="img" :aria-label="`${Math.round(summary.ratio * 100)} percent of the budget spent`"><span :style="{ width: summary.ratio * 100 + '%' }" :class="{ over: summary.over }"></span></div>
    <ul v-if="summary.byCategory.length" class="split" aria-label="Spending by category">
      <li v-for="c in summary.byCategory" :key="c.id"><span aria-hidden="true">{{ c.mark }}</span> {{ c.label }} <strong>{{ fmt(c.cents) }}</strong></li>
    </ul>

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
.tallies{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:0 0 12px}
.tallies p{margin:0;padding:10px 12px;border-top:2px solid #3f6b52;background:#eef2e6}
.tallies span{display:block;font:italic 14px 'Crimson Text',Georgia,serif;color:#3f6b52}
.tallies strong{font:600 25px/1.3 'Crimson Text',Georgia,serif;font-variant-numeric:lining-nums tabular-nums;color:#1f2a44}
.tallies .over{border-top-color:#7b0323;background:#f7e1dc}.tallies .over span,.tallies .over strong{color:#7b0323}
.tallies .planned{border-top-style:dashed;background:transparent}
.gauge{height:10px;border:1px solid #3f6b52;background:repeating-linear-gradient(90deg,transparent 0 9px,#3f6b5222 9px 10px);margin-bottom:14px}
.gauge span{display:block;height:100%;background:#3f6b52}.gauge span.over{background:#7b0323}
.split{list-style:none;display:flex;flex-wrap:wrap;gap:6px 18px;margin:0 0 18px;padding:0;font:15px 'Crimson Text',Georgia,serif;color:#493020}
.split strong{font-weight:600;margin-left:4px}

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
