<script setup lang="ts">
defineProps<{ kind: string }>()
</script>
<template>
  <svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="#263d39" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <g v-if="kind.startsWith('coffee') || kind === 'count'">
      <path fill="#f8bd62" d="M6 18h29v9q0 13-15 13T6 27z"/>
      <path d="M35 21q14-3 6 8l-7 3M15 13q-5-4 1-8m8 8q5-4 0-9M6 41h31"/>
      <path stroke="#fff9e7" d="M11 23v5"/>
    </g>
    <g v-else-if="kind==='sleep'">
      <path fill="#a8b6ee" d="M24 5a19 19 0 1 0 18 25Q18 35 24 5Z"/>
      <path fill="#ffce64" d="m35 4 2 7 6 2-6 2-2 7-2-7-6-2 6-2Z"/>
      <path d="M12 25q3 4 6 0"/>
    </g>
    <g v-else-if="['walking','walk-days','steps','duration'].includes(kind)" transform="rotate(-12 24 24)">
      <path fill="#f4977c" d="M5 34V16l6-3q4 9 12-2l9 13q12 2 11 10Z"/>
      <path fill="#fff8df" d="M5 32h38v6H5Z"/><path d="m21 21 5-4m0 9 4-4M6 24l9 8"/>
    </g>
    <g v-else-if="kind==='gym-habit'" transform="rotate(-30 24 24)">
      <path d="M3 24h42" stroke-width="5"/><rect v-for="x in [7,33]" :key="x" :x="x" y="12" width="8" height="24" rx="2" fill="#95ceaf"/>
    </g>
    <g v-else-if="kind.startsWith('coke') || kind==='quantity'">
      <path fill="#ee8c80" d="M11 15h26l-4 27H15Z"/><path d="M9 15h30M24 15l5-10h9"/>
      <circle cx="24" cy="27" r="6" fill="#fff8df"/>
    </g>
    <g v-else-if="['mood','category','anxiety','activities'].includes(kind)">
      <circle cx="24" cy="24" r="19" fill="#ffcd69"/><path d="M16 26q8 14 16 0m-14-8v3m12-3v3"/>
    </g>
    <g v-else-if="['habit','habits'].includes(kind)">
      <path fill="#89c6a0" d="M23 38Q-3 34 6 10q24 4 17 28Zm1-7Q19 7 43 6q4 22-19 25Z"/>
      <path d="m13 21 10 14v8m0-13 12-14"/>
    </g>
    <g v-else transform="rotate(9 24 24)">
      <rect x="9" y="6" width="30" height="36" rx="4" fill="#c7b6ef"/>
      <path d="M16 6v36M6 15h6M6 24h6M6 33h6M22 17h11M22 23h8"/>
    </g>
  </svg>
</template>
