<template>
  <svg class="hills" aria-hidden="true" viewBox="0 0 720 208" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <path id="tracker-fir" d="M-3 0v-17l-15 1 11-21-8 1 10-20h-5L0-83l10 27H6l9 20-8-1 11 21-15-1V0Z"/>
      <g id="tracker-bloom">
        <path d="M0 1Q-3 12 2 28m-2-9-8-7m8 10 8-9" fill="none" stroke="#214e46" stroke-width="2"/>
        <path d="M-3-3C-9-14 7-14 3-4 14-9 14 5 4 3 10 12-6 14-3 4-13 9-15-6-3-3"/>
        <circle r="2.6" fill="#ffc248"/>
      </g>
      <pattern id="tracker-meadow" width="25" height="13" patternUnits="userSpaceOnUse">
        <path d="m4 8 3-3m11 1 3 4" stroke="#faf3cf" stroke-linecap="round" opacity=".5" stroke-width="1.5"/>
      </pattern>
    </defs>
    <g class="daylight">
      <circle cx="437" cy="76" r="43" fill="#ffbd4d"/>
      <path v-for="n in 16" :key="n" :transform="'rotate('+n*22.5+' 437 76)'" d="M437 25v-10" stroke="#ef9d3c" stroke-width="3.5" stroke-linecap="round"/>
    </g>
    <g class="night" fill="#ffdf91">
      <path d="M464 35a40 40 0 1 1-51 53q49 9 51-53"/>
      <path v-for="p in [[176,100],[263,41],[324,78],[391,47],[487,16],[543,63],[676,23],[369,16]]" :key="p[0]" :transform="'translate('+p.join(' ')+')'" d="M0-7Q1 0 6 0 1 1 0 7-1 0-6 0-1-1 0-7"/>
    </g>
    <g fill="#fffdf2" opacity=".83">
      <path d="M124 94q3-10 23-10 12-32 40-17 18-7 26 12 30-4 43 11Z"/>
      <path d="M477 73q14-11 31-10 20-33 45-8 19-6 24 8 20 0 27 6Z"/>
    </g>
    <g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
      <path d="M290 48q10-1 15 7 3-9 14-10m-62 22q7 0 11 6 3-7 12-8m50 11q6-1 10 4 2-6 9-7"/>
    </g>
    <path fill="var(--ridge)" d="M57 208q91-40 183-66l86-50q9-5 18 0l35 16 41-12 38 11 77-24 40 14 101-50 44 11v150Z"/>
    <path fill="var(--wood)" d="M98 208q130-100 227-73t149-3q167-56 246-43v119Z"/>
    <path fill="var(--grass)" d="M32 208q121-65 237-49c116 16 180-62 334-18l117 32v35Z"/>
    <path fill="url(#tracker-meadow)" d="M105 208q121-52 164-49c116 16 180-62 334-18l117 32v35Z"/>
    <path fill="#f2cb8a" d="M483 139c-129 20 19 22-37 38-20 6-113 6-147 31h111c28-19 122-27 58-46-33-10 1-16 23-20Z"/>
    <g fill="var(--pine)">
      <use href="#tracker-fir" transform="translate(250 164) scale(.62)"/>
      <use href="#tracker-fir" transform="translate(275 160) scale(.84)"/>
      <use href="#tracker-fir" transform="translate(554 139) scale(.82)"/>
      <use href="#tracker-fir" transform="translate(576 140) scale(.68)"/>
    </g>
    <g transform="translate(446 98) rotate(-3)">
      <path fill="#833e36" d="M53-3h10v23H53Z"/>
      <path fill="#fff0c9" d="M2 43V18L22-6l20 23v26Z"/>
      <path fill="#f0b17c" d="M42 17h40v26H42Z"/>
      <path fill="#cd5432" d="m-5 19 24-28h45l25 28H39L21-3 2 19Z"/>
      <path fill="#29483e" d="M16 43V26h11v17zm35-18h8v10h-8zm15 0h8v10h-8zM18 9h6v7h-6Z"/>
      <path class="night" fill="#ffe484" d="M51 25h8v10h-8zm15 0h8v10h-8zM18 9h6v7h-6Z"/>
    </g>
    <path fill="var(--pine)" d="M444 208q200-81 276-68v68ZM0 208q108-4 178-38 59-10 163 38Z"/>
    <use href="#tracker-fir" transform="translate(654 182) scale(1.85)" fill="var(--pine)"/>
    <use href="#tracker-fir" transform="translate(700 180) scale(1.36)" fill="var(--deep)"/>
    <use href="#tracker-fir" transform="translate(607 166)" fill="var(--deep)"/>
    <path fill="var(--deep)" d="M537 208q82-47 183-37v37Zm-466 0q85-28 167 0Z"/>
    <use v-for="(p,i) in [[125,192],[156,181],[184,191],[206,162],[228,178],[253,188],[555,196],[581,177],[610,186],[649,164],[675,181],[701,154]]"
      :key="i" href="#tracker-bloom" :transform="'translate('+p.join(' ')+') rotate('+(i%2?12:-14)+') scale('+(i%3?.84:1.1)+')'" :fill="['#ff8564','#fff7dc','#ffbc43'][i%3]"/>
  </svg>
</template>
<style scoped>
.hills{--ridge:#a6c8c0;--wood:#669d87;--grass:#adc76d;--pine:#35705b;--deep:#174c43;color:#36554b}
.night{display:none}
:root[data-theme=dark] .hills{--ridge:#616e91;--wood:#395775;--grass:#497879;--pine:#234e50;--deep:#18363c;color:#efe3cb}
:root[data-theme=dark] .night{display:block}
:root[data-theme=dark] .daylight{display:none}
:root[data-theme=dark] g[opacity]{opacity:.13}
</style>
