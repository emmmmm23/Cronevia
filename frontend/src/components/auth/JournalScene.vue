<template>
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 540" aria-hidden="true" fill="none">
    <defs>
      <linearGradient id="js-paper">
        <stop stop-color="#edd8af"/>
        <stop offset=".08" stop-color="#fff2d6"/>
        <stop offset=".36" stop-color="#fff6df"/>
        <stop offset=".49" stop-color="#e3c896"/>
        <stop offset=".503" stop-color="#b49870"/>
        <stop offset=".53" stop-color="#edd9ae"/>
        <stop offset=".68" stop-color="#fff4da"/>
        <stop offset="1" stop-color="#f9e8c5"/>
      </linearGradient>
      <linearGradient id="js-sky" x2="0" y2="1">
        <stop stop-color="#589ea2"/>
        <stop offset=".57" stop-color="#ffcb90"/>
        <stop offset="1" stop-color="#ffd799"/>
      </linearGradient>
      <linearGradient id="js-ink">
        <stop stop-color="#0c2328"/>
        <stop offset=".28" stop-color="#244249"/>
        <stop offset=".48" stop-color="#486268"/>
        <stop offset=".6" stop-color="#20373a"/>
        <stop offset="1" stop-color="#051a1f"/>
      </linearGradient>
      <filter id="js-grain" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".56" numOctaves="3" stitchTiles="stitch"/>
        <feColorMatrix type="saturate" values="0"/>
        <feComponentTransfer>
          <feFuncA type="linear" slope=".29"/>
        </feComponentTransfer>
        <feComposite in2="SourceGraphic" operator="in"/>
        <feBlend in2="SourceGraphic" mode="multiply"/>
      </filter>
      <filter id="js-lift" x="-35%" y="-35%" width="180%" height="185%">
        <feDropShadow dx="-3" dy="6" stdDeviation="4" flood-color="#211308" flood-opacity=".28"/>
      </filter>
      <g id="js-leaf">
        <path d="M0 0Q-26-28 4-63C1-48 26-28 0 0" fill="currentColor"/>
        <path d="M0 0Q-2-30 4-61Q9-30 0 0" fill="#ebd589" opacity=".36"/>
        <path d="M0-3Q0-36 3-48M1-20L-7-31M1-28L9-40" stroke="#fbe2a6" opacity=".65" stroke-width=".8"/>
      </g>
      <g id="js-flower">
        <path v-for="i in 9" :key="i" :transform="`rotate(${40*i})`"
          d="M0 0C-4-4-11-21-4-22Q-2-25 0-22C12-26 6-7 0 0" fill="currentColor" stroke="#fff3cf" stroke-width="1.3"/>
        <circle r="7" fill="#ae5326"/>
        <circle cx="-1" cy="-1" r="6" fill="#f4a52f"/>
        <path d="M-4 0L-2-2M0 2L1 0M3-2L2-4M3 4L5 1" stroke="#ad4e26" stroke-width="1.5"/>
      </g>
      <path id="js-pine" d="M0 0L-4 13L-2 12L-7 21L-4 20L-10 31L-6 30L-13 43H12L6 30L10 31L4 20L7 21L2 12L4 13Z"/>
      <path id="js-glint" d="M0-14Q1-1 10 0Q1 1 0 14Q-1 1-10 0Q-1-1 0-14" fill="#ffe0a3"/>
      <path id="js-tape" fill="#e9b864" opacity=".78" d="M0 0H82L79 5L82 8L79 11L82 15L80 20H0L2 16L0 13L3 9L0 7L2 4Z"/>
      <path id="js-spread" d="M51 129Q154 102 240 142Q314 106 429 127L427 403Q323 381 240 418Q146 376 51 402Z"/>
    </defs>

    <use href="#js-glint" transform="translate(45 92)"/>
    <use href="#js-glint" transform="translate(432 56) scale(.75)"/>
    <use href="#js-glint" transform="translate(111 489) scale(.6)"/>
    <g filter="url(#js-grain)">
      <!-- Cloth cover, page edges and ribbon -->
      <g transform="rotate(-10 240 270)">
        <path d="M36 132Q36 124 46 123Q139 105 240 146Q345 107 435 123Q444 124 444 134V414Q444 422 435 422Q338 403 257 433Q239 444 222 433Q130 405 44 422Q36 422 36 412Z"
          fill="#903f28" stroke="#d8824d" stroke-width="4" filter="url(#js-lift)"/>
        <use href="#js-spread" transform="translate(0 14)" fill="#d2ac78" stroke="#593c26" stroke-width="2"/>
        <use v-for="i in 4" :key="i" href="#js-spread" :transform="`translate(0 ${i*3})`"
          fill="#fae4b9" stroke="#c29b68"/>
        <path d="M267 392Q266 451 281 485L267 480L258 492Q249 448 249 398" fill="#df623b"/>
        <path d="M256 420Q256 454 264 480" stroke="#ffb163" stroke-width="2"/>
        <use href="#js-spread" fill="url(#js-paper)" stroke="#fff6d9" stroke-width="1.5"/>
        <g stroke="#858f80" stroke-width=".85" opacity=".55">
          <path v-for="i in 15" :key="i" :transform="`translate(0 ${i*15})`"
            d="M67 144Q147 126 225 157M254 157Q323 127 409 143"/>
        </g>
        <path d="M240 144V416" stroke="#a78456" opacity=".54"/>

        <!-- Pressed wildflowers -->
        <g stroke-linecap="round">
          <path d="M277 384Q342 245 342 112M293 345Q340 278 388 238M308 299Q288 243 289 194M323 239Q362 212 385 167"
            stroke="#5b692d" stroke-width="3"/>
          <use href="#js-leaf" transform="translate(294 348) rotate(-29)" color="#677f46"/>
          <use href="#js-leaf" transform="translate(296 342) rotate(69) scale(1.14)" color="#416444"/>
          <use href="#js-leaf" transform="translate(312 287) rotate(-10) scale(.82)" color="#96a34d"/>
          <use href="#js-leaf" transform="translate(346 282) rotate(76) scale(.68)" color="#809349"/>
          <use href="#js-leaf" transform="translate(303 281) rotate(-54) scale(.87)" color="#476744"/>
          <use href="#js-leaf" transform="translate(326 233) rotate(67) scale(.78)" color="#3d6347"/>
          <use href="#js-leaf" transform="translate(330 207) rotate(-29) scale(.97)" color="#5d7a43"/>
          <use href="#js-leaf" transform="translate(338 173) rotate(17) scale(.8)" color="#83924b"/>
          <use href="#js-flower" transform="translate(343 105) rotate(11) scale(1.55)" color="#e9663f"/>
          <use href="#js-flower" transform="translate(385 167)" color="#ed8650"/>
          <use href="#js-flower" transform="translate(289 194) scale(.88)" color="#f5ac3c"/>
          <use href="#js-flower" transform="translate(388 238) scale(.77)" color="#e9643a"/>
          <use href="#js-tape" transform="translate(256 332) rotate(19) scale(.93)"/>
        </g>

        <!-- Mountain instant print -->
        <g transform="translate(51 104) rotate(-7 94 102)" filter="url(#js-lift)">
          <rect width="188" height="205" rx="2" fill="#fffbeb"/>
          <g transform="translate(10 10)">
            <path d="M0 0H168V158H0Z" fill="url(#js-sky)"/>
            <circle cx="115" cy="44" r="21" fill="#fff1bd"/>
            <path d="M0 32Q10 26 23 29Q34 18 48 30L78 34H0M124 52Q135 48 141 49Q154 42 168 47V53" fill="#fff5d7" opacity=".78"/>
            <path d="M0 94L26 61L38 66L65 31L76 46L81 45L104 74L130 60L139 68L168 54V124H0" fill="#698893"/>
            <path d="M15 74L26 61L38 66L65 31L76 46L81 45L97 66L79 57L81 63L66 50L56 64L54 59L39 79L41 71L28 67Z" fill="#f8efe0"/>
            <path d="M20 96L56 64L48 86L66 50L60 86L83 72L110 101" fill="#345866"/>
            <path d="M0 79L33 91L64 84L102 102L142 78L168 70V121H0" fill="#356965"/>
            <path d="M0 106H168V158H0" fill="#6babad"/>
            <path d="M0 110L86 113L24 116L108 119L71 121L0 119M168 111L120 116L168 118M40 134L138 129L60 137" fill="#b4d2bf"/>
            <path d="M98 112H129L110 115L133 117L93 118L114 121H100L123 126L107 127" fill="#ffe2a3"/>
            <g fill="#193f3e">
              <path d="M0 98L45 120L0 116M168 93L124 111L168 109M0 127L66 149L98 151L168 125V158H0"/>
              <use v-for="(height,i) in [59,45,34,42,23,26,15,18,11]" :key="i" href="#js-pine"
                :transform="`translate(${6+i*5} ${108+i*1.4-height}) scale(.56 ${height/43})`"/>
              <use v-for="(height,i) in [81,59,38,53,34,18,28,19,14]" :key="i" href="#js-pine"
                :transform="`translate(${158-i*7} ${138+i*2-height}) scale(.9 ${height/43})`"/>
            </g>
            <path d="M80 23Q85 21 88 25Q90 20 96 20M65 15Q68 14 71 16Q72 13 76 13" stroke="#244a4d" stroke-width="1.5"/>
          </g>
          <use href="#js-tape" transform="translate(39 -7) rotate(-4) scale(1.28)"/>
        </g>
        <!-- Perforated sun stamp and postal cancellation -->
        <g transform="translate(95 349) rotate(19)">
          <rect x="-29" y="-35" width="58" height="70" fill="#fff8df" stroke="#fff8df" stroke-width="7" stroke-dasharray="4 3"/>
          <path d="M-25-31H25V31H-25Z" fill="#cc5634"/>
          <circle r="10" fill="#ffdf8f"/>
          <path v-for="i in 18" :key="i" :transform="`rotate(${i*20})`" d="M0-12V-20" stroke="#ffdf8f" stroke-width="2"/>
          <path d="M-20-25H20M-20 25H20" stroke="#ffdf8f"/>
        </g>
        <g transform="translate(146 365) rotate(-9)" stroke="#394744" opacity=".78" stroke-width="1.4">
          <circle r="24"/><circle r="19"/>
          <path v-for="i in 4" :key="i" :transform="`translate(0 ${i*5})`" d="M-10-7C14-17 30 3 58-7"/>
        </g>
        <use href="#js-flower" transform="translate(206 316) scale(1.1)" color="#fffaf1"/>
        <use href="#js-flower" transform="translate(178 300) scale(.65)" color="#f9b640"/>
      </g>

      <!-- Brass-trimmed fountain pen -->
      <g transform="translate(445 249) rotate(32)" filter="url(#js-lift)">
        <path d="M-11 10Q0-4 11 10V148L8 195H-8L-11 148Z" fill="url(#js-ink)"/>
        <path d="M-11 13H11M-11 81H11M-11 88H11M-8 193H8" stroke="#efa953" stroke-width="4"/>
        <path d="M-5 14V61" stroke="#ffdb8f" stroke-width="4" stroke-linecap="round"/>
        <path d="M-6 195H6L9 210L0 232L-9 210Z" fill="#ffcf73" stroke="#a76727"/>
        <path d="M0 230V209" stroke="#493720" stroke-width="1.4"/>
        <circle cy="209" r="2.3" fill="#493720"/>
      </g>
    </g>
  </svg>
</template>
