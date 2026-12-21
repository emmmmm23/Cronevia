<template>
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 160" aria-hidden="true"
    focusable="false" fill="none" stroke="#243d3c" stroke-width="2.4"
    stroke-linecap="round" stroke-linejoin="round">
    <path fill="#243d3c" opacity=".16" stroke="none"
      d="M44 141q8-11 123-15t139 9q11 12-115 15T44 141Z" />

    <!-- Morning sun -->
    <g transform="translate(72 46) rotate(-10)">
      <path stroke="#f7ae32" stroke-width="4"
        d="M0-32v-8M16-28l5-8M28-16l8-4M32 0h8M28 16l6 4M16 28l4 7M0 32v7M-16 28l-4 6M-28 16l-8 4M-32 0h-9M-28-16l-7-5M-16-28l-4-8" />
      <path fill="#ffcf54" d="M-26 0C-27-35 25-36 26-1S-25 36-26 0Z" />
      <path stroke="#ffe994" stroke-width="3" d="M-20-7q3-9 13-13M-2-21h2" />
      <path stroke="#fa9060" stroke-width="5" d="M-16 4h4M12 4h4" />
      <path stroke-width="3.4" d="M-8-5v3M8-5v3" />
      <path d="M-7 6q7 10 14 0" />
    </g>

    <!-- Sprig -->
    <g fill="#65ad8b">
      <path d="M105 139Q69 132 47 103" />
      <path d="M61 118Q33 118 24 93Q53 94 61 118Z" />
      <path fill="#32877a" d="M78 129Q49 116 35 136Q61 145 78 129Z" />
      <path fill="#32877a" d="M79 129Q59 105 76 88Q91 109 79 129Z" />
      <path d="M95 136Q80 113 100 103Q107 123 95 136Z" />
      <path stroke="#c3dda1" stroke-width="1.6"
        d="M36 101l16 11M49 133l17-2M76 100l2 16M96 126l2-13" />
    </g>

    <!-- Tent, paper stack and binding -->
    <g transform="rotate(-6 175 83)">
      <path fill="#377f76" d="M117 31h128l24 102q1 6-5 6H113Z" />
      <path fill="#254f4b" d="M239 59l-9 74h29Z" />
      <path fill="#e8c697" d="M113 34h132l-9 101q0 5-6 5H101q-6 0-5-6Z" />
      <path fill="#fff6da" d="M111 32q0-6 7-6h122q7 0 6 6l-10 94q-1 7-8 7H99q-6 0-5-7Z" />
      <path fill="#f28c59" d="M111 32q0-6 7-6h122q7 0 6 6l-2 18H108Z" />
      <path stroke="#ffc18a" stroke-width="3" d="M116 45h34m6 0h9m44 0h28" />
      <g v-for="x in [125, 147, 169, 191, 213, 235]" :key="x" :transform="`translate(${x} 36)`">
        <circle r="3.4" fill="#243d3c" />
        <path d="M-5-10C-5-26 7-24 2-4L1 0" stroke-width="5.8" />
        <path d="M-4-12C-3-21 5-23 2-6" stroke="#fff2c8" stroke-width="2" />
      </g>
      <g transform="translate(115 60) skewX(-8)">
        <path stroke="#cfc5a7" stroke-width="1.5"
          d="M0 0h115v63H0ZM23 0v63M46 0v63M69 0v63M92 0v63M0 21h115M0 42h115" />
        <path fill="#ffdb82" stroke="none"
          d="M48 44l19-1v18l-20 1Z" />
        <path stroke="#218378" stroke-width="4.3"
          d="M5 10l5 6 9-13M28 10l5 5 10-12M74 9l5 7L90 3M98 10l5 5 9-11M5 31l5 6 10-14M51 31l5 6 10-13M74 32l5 5 10-13M28 52l5 6 10-12" />
        <path stroke="#d86743" stroke-width="3.3" d="M51 52l6 6 11-14" />
      </g>
      <path stroke="#cb9363" stroke-width="1.5" stroke-dasharray="1 4" opacity=".55"
        d="M100 128h56m49 0h24m-96-73h24m63 0h15" />
    </g>

    <!-- Pencil -->
    <g transform="translate(217 146) rotate(-46)">
      <path fill="#ffd097" d="M0 0l25-10h99v20H25Z" />
      <path fill="#243d3c" d="M0 0l9-3q3 3 0 6Z" />
      <path fill="#ff8b39" d="M25-10h98v20H25q6-4 0-7 6-3 0-6 6-3 0-7Z" />
      <path stroke="#ffc35f" stroke-width="4" d="M33-6h79" />
      <path stroke="#ce542d" stroke-width="4" d="M32 6h81" />
      <path fill="#ef8977" d="M120-10h12q12 0 12 10t-12 10h-12Z" />
      <path fill="#a6d3be" d="M113-11h13v22h-13Z" />
      <path stroke-width="1.5" d="M118-10v20m4-19V2" />
      <path stroke="#ffbc9b" d="M130-6q7-1 9 4" />
    </g>
    <path fill="#ffcc57" stroke-width="1.8"
      d="M278 14q1 13 12 15-11 1-12 14-2-13-12-14 10-2 12-15ZM315 90q1 9 9 10-8 1-9 10-1-9-9-10 8-1 9-10Z" />
  </svg>
</template>
