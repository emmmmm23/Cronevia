<template>
  <span class="postcard" aria-hidden="true">
    <span class="print">
      <svg viewBox="0 0 260 184" fill="none">
        <defs>
          <linearGradient id="sunset" x2="0" y2="1">
            <stop stop-color="#91c7cd"/><stop offset=".64" stop-color="#ffcb96"/><stop offset="1" stop-color="#f48a76"/>
          </linearGradient>
        </defs>
        <path fill="url(#sunset)" d="M0 0h260v184H0z"/>
        <circle cx="155" cy="88" r="33" fill="#fff1ac"/>
        <path fill="#ffefd5" d="M10 50q8-7 24-6 18-20 35-4 16-4 24 7l22 3zm164-16q4-4 17-5 12-17 25-4 13-4 22 6l16 3z"/>
        <path fill="#9b8090" d="M0 65q27-2 63 19l31 10 15-2 32 20 52-23 15 3 52-29v70H0"/>
        <path fill="#406666" d="M0 79q26 2 49 17l19-1 60 22 58-7q37-16 48-15l26-14v43H0"/>
        <path fill="#58a3a0" d="M0 113h260v71H0z"/>
        <path fill="#ffdd9a" d="M124 114h66l-35 5 38 2-54 4 33 3-18 3 15 5-46 2 30-5-25-3 15-3-32-4 40-4z"/>
        <path stroke="#fef1d2" stroke-width="2" stroke-linecap="round" d="M28 124h25m16 10h29m-74 15h12m108-2h15m-104 21h58m103-45h20m-36 13h24m-98 20h15"/>
        <path fill="#f7cf8a" d="M0 137q28-7 63 19t100 21l97-26v33H0"/>
        <g stroke="#253f46" stroke-linecap="round">
          <path stroke-width="6" d="M18 151Q49 112 51 66"/>
          <path fill="#254a46" d="M50 69Q22 32 1 69q25-11 44-1Q9 61 10 95q12-18 38-24-20 11-11 38 2-20 15-37 12 6 21 31 5-19-17-34 24-3 43 13-6-28-43-17 20-20 34-18-20-13-38 16-4-36-32-31 20 10 30 37"/>
          <path stroke-width="2" d="M120 37q8 0 11 6 4-6 12-5m-39 17q6 0 9 4 4-5 10-4"/>
        </g>
      </svg>
    </span>
    <img class="ticket" src="/stickers-builtin/ticket-01.svg" alt=""/>
    <img class="flower" src="/stickers-builtin/gumamela-01.svg" alt=""/>
    <img class="boat" src="/stickers-builtin/banca-01.svg" alt=""/>
  </span>
</template>

<style scoped>
.postcard{display:block;position:relative;width:100%;aspect-ratio:1.3;color-scheme:light;isolation:isolate;pointer-events:none}
.print{position:absolute;inset:8% 13% 6%;background:#fffcf3;padding:4% 4% 11%;box-shadow:1px 4px 10px #492e1e38;transform:rotate(-7deg)}
.print::after{content:'';position:absolute;width:54%;height:15%;top:-6%;left:25%;background-color:#efaa91eb;background-image:repeating-linear-gradient(90deg,#fff6 0 5px,transparent 5px 10px),repeating-linear-gradient(#fff6 0 5px,transparent 5px 10px);transform:rotate(12deg);clip-path:polygon(0 5%,100% 0,98% 26%,100% 55%,97% 70%,100% 100%,0 100%,2% 70%,0 50%,2% 30%)}
svg{width:100%;height:100%;object-fit:cover}
img{position:absolute;filter:drop-shadow(1px 3px 2px #48211126)}
.flower{width:29%;left:0;bottom:2%;transform:rotate(-18deg)}
.ticket{width:47%;right:0;top:11%;transform:rotate(22deg);z-index:-1}
.boat{width:30%;bottom:8%;right:2%;transform:rotate(9deg)}
</style>
