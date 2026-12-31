const icons={
settings:'M3 6h8m4 0h6M3 17h3m4 0h11 M11 3h4v6h-4zM6 14h4v6H6z',
note:'M4 4h16v13H9l-5 4z M8 9h8m-8 4h5',
test:'M9 3h6m-5 0v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3 M7 15h10',
swap:'M4 8h16l-4-4M20 16H4l4 4',
team:'M3 21v-2a6 5 0 0112 0v2 M13 7a4 4 0 11-8 0 4 4 0 018 0 M16 4a4 4 0 010 7m2 4q4 0 4 6',
sync:'M3 10a9 9 0 0115-5l3 3m0-5v5h-5M21 14a9 9 0 01-15 5l-3-3m0 5v-5h5',
arrow:'M5 12h14m-5-5 5 5-5 5',

home:'M3 4h7v7H3z M14 4h7v4h-7z M3 15h7v6H3z M14 12h7v9h-7z',
map:'M9 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M2 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M16 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M12 8v4H5v3m7-3h7v3',
file:'M5 3h9l5 5v13H5z M14 3v6h5M9 13h6M9 17h5',
folder:'M2 6a2 2 0 0 1 2-2h5l3 3h8q2 0 2 2v9a2 2 0 0 1-2 2H4q-2 0-2-2zM3 10h18',
ai:'M10 4Q11 12 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 4ZM19 1v7M15.5 4.5h7',
clock:'M2.5 12a9.5 9.5 0 1 0 19 0 9.5 9.5 0 1 0-19 0M12 6v6l4 2',
image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M3 18l6-6 4 4 3-3 5 5M14 8a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0',
video:'M4 5h10q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M16 10l6-4v12l-6-4',
bell:'M5 10a7 7 0 1 1 14 0q0 5 2 7H3q2-2 2-7M10 20q2 3 4 0',
switch:'M5 8h14l-4-4M19 16H5l4 4',
reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
check:'M4 12l5 5 11-11',done:'M21 11v1a9 9 0 1 1-5-8M8 11l4 4L22 4',
close:'M6 6l12 12M6 18L18 6', expand:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
down:'M6 9l6 6 6-6',search:'M3 10.5a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0M16 16l5 5',
link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
edit:'M4 16L16 4q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM13 7l4 4',
play:'M6 3l14 9-14 9z', pause:'M8 5v14m8-14v14',menu:'M3 6h18M3 12h18M3 18h18',
eye:'M2 12Q12 -3 22 12Q12 27 2 12M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
info:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 11v6M12 7v.5',
alert:'M12 3L1.8 20h20.4zM12 9v4m0 3v.5',chat:'M4 3h16a2 2 0 0 1 2 2v12H9l-6 4v-16q0-2 1-2M8 9h8M8 13h5'
}
const I=(k,w=19)=>`<svg class="ico" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[k]||icons.file}"/></svg>`
const logo='<img src="/mark.svg" width="34" height="34" alt="">'
const names=['林夏','苏禾','陈一舟','陆远'],jobs=['答辩材料','前端开发','产品负责人','后端与测试']
function av(j,w=32){
let bg=['#ffd7ae','#c5e3fc','#d9dbfc','#d6eacb'][j], hair=['#472c26','#30282a','#272638','#283132'][j],skin=['#ffceac','#fbceab','#f4bc90','#f6cbac'][j]
return `<svg class="av" width="${w}" height="${w}" viewBox="0 0 48 48" role="img" aria-label="${names[j]}"><rect width="48" height="48" fill="${bg}"/><g fill="${hair}">${['<circle cx="32" cy="9" r="8"/><path d="M12 36Q-1 7 23 6T36 36Z"/>','<path d="M7 38Q1 4 24 5Q47 4 41 39Z"/>','<path d="M11 26Q5 18 9 13L6 12Q12 2 22 5Q31 0 38 10L42 9Q39 12 38 24Z"/>','<path d="M10 28C1 19 7 7 14 7Q18 1 24 6Q34 3 37 11Q45 17 38 26Z"/>'][j]}</g>
<path d="M5 50Q7 36 24 36T43 50" fill="${['#188c79','#4d84b5','#605a9b','#344e4a'][j]}"/><path d="M17 37l7 9 7-9" fill="#fff"/><rect x="20" y="29" width="8" height="12" rx="4" fill="${skin}"/><g fill="${skin}"><ellipse cx="24" cy="22.5" rx="13" ry="14.3"/><circle cx="11" cy="25" r="3"/><circle cx="37" cy="25" r="3"/></g><path fill="${hair}" d="${['M10 25Q8 8 21 6Q39 4 38 25Q33 21 30 13Q22 20 13 20L12 26Z','M10 27Q6 9 17 8Q40 0 38 26L34 17 29 19 26 13 24 19 14 19Z','M10 23Q6 8 19 6T39 22L32 14Q24 19 18 16L21 13 13 19 12 24Z','M10 23Q5 11 15 8Q32 0 38 20L34 17Q30 20 26 16Q19 19 16 16Z'][j]}"/><g fill="#3b2e29"><ellipse cx="19" cy="24" rx="1.25" ry="1.65"/><ellipse cx="29" cy="24" rx="1.25" ry="1.65"/></g><path d="M21.5 29q2.5 2.5 5 0" stroke="#a25646" stroke-linecap="round" stroke-width="1.3" fill="none"/>${j===3?'<g stroke="#253433" stroke-width="1.5" fill="none"><circle cx="18" cy="24" r="5"/><circle cx="30" cy="24" r="5"/><path d="M23 24h2"/></g>':'<path d="M14 27h3m14 0h3" stroke="#ec987f" stroke-width="2" stroke-linecap="round"/>'}</svg>`
}
Object.assign(icons,{
board:'M3 4h18v13H3zM8 21l4-4 4 4M12 17v4M7 13l4-4 3 3 3-4',
reel:'M3 4h18v16H3zM3 9h18M10 12l5 2.5-5 2.5zM6 9l3-5m3 5 3-5m3 5 3-5',
cube:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 4.5l9 5',
mic:'M9 6a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0zM5 11v1a7 7 0 1 0 14 0v-1M12 19v3',
flag:'M5 22V3q3-2 7 0t8 0v10q-3 2-8 0t-7 0',
bulb:'M9 18q0-2-2-4a7 7 0 1 1 10 0q-2 2-2 4zM10 21h4',
undo:'M9 4L3 10l6 6M3 10h10q8 0 8 9',
inbox:'M3 13L7 4h10l4 9v7H3zM3 13h6l1 3h4l1-3h6',
right:'M9 6l6 6-6 6',plus:'M5 12H19M12 5v14',cloud:'M3 15a5 5 0 0 1 3-7 6 6 0 0 1 12 1 5 5 0 0 1-1 10H6q-3 0-3-4M9 13l2 2 4-4',
pin:'M5 4h14l-3 3v4l3 4H5l3-4V7zM12 15v7',
})
const campus=(id='B')=>{
let seed=1769;function r(){seed=seed*16807%2147483647;return seed/2147483647}
let times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const grove=(x,y,n,step,sz,palette)=>times(n,i=>{let cx=x+i*step,cy=y+9*r(),s=sz*(.5+.8*r()),k=palette[Math.floor(palette.length*r())];return `<g transform="translate(${cx} ${cy}) scale(${s})"><path d="M-14 0Q-25-15-14-19Q-15-30-5-29Q-3-36 6-31Q15-30 14-19Q23-18 18-1Z" fill="${k}"/><path d="M-15-2Q-20-16-5-14Q2-23 8-18L18-3Z" fill="#123d3d" opacity=".13"/><path d="M0 6l1-28m-1 14-8-8m8 5 9-12" stroke="#194c40" stroke-width="1.3" fill="none" opacity=".45"/></g>`})
return `<svg class="land" viewBox="0 0 860 210" preserveAspectRatio="xMaxYMid meet" aria-hidden="true"><defs>
<linearGradient id="skyID" x2=".25" y2="1"><stop stop-color="#b5e5f4"/><stop offset="1" stop-color="#f6f8d8"/></linearGradient>
<linearGradient id="veilID"><stop stop-color="#e0f6ef"/><stop offset=".26" stop-color="#e0f6ef" stop-opacity=".96"/><stop offset=".58" stop-color="#e0f6ef" stop-opacity="0"/></linearGradient>
<filter id="textureID"><feTurbulence baseFrequency=".46" numOctaves="3" type="fractalNoise" stitchTiles="stitch"/></filter>
<g id="wingID"><path fill="#ffebc3" d="M0 0h144v72H0z"/><path fill="#e19964" d="M-5 1L8-12h126l15 13z"/><path fill="#ac664b" d="M-4 0h151v4H-4z"/><path fill="#c68a61" d="M0 5h143v3H0zM0 26h143v3H0zM0 48h143v3H0z"/>
${times(8,i=>times(3,j=>`<path d="M${7+17*i} ${12+21*j}h9v12h-9z" fill="#587b79"/><path d="M${7+17*i} ${12+21*j}h9v4h-9z" fill="#385359"/>`))}</g></defs>
<path fill="url(#skyID)" d="M0 0H860V210H0z"/><circle fill="#fff7d3" cx="566" cy="71" r="37"/>
<g fill="#fffdf2"><path d="M250 68q20-30 50-21q29-38 52-13q17-7 36 18q30-6 53 16Z"/><path d="M480 104q23-18 42-13q17-31 45-17q15-10 38 9q20-11 51 21z"/><path d="M706 69q12-21 43-18q16-29 43-12q30-17 54 9l14 1v20z"/></g>
<path fill="#99d4cf" d="M40 165L360 135Q415 125 448 104Q464 90 493 109L531 126L620 95L724 114L802 77L860 97V210H0Z"/>
<path fill="#76b9b0" d="M268 166Q409 86 455 120T539 125Q585 103 670 130L767 110Q824 78 860 86V210H0Z"/>
${grove(362,166,30,18,.95,['#73b39d','#79baa1','#8cc5a4'])}
<use href="#wingID" transform="translate(465 140) scale(.78)"/><use href="#wingID" transform="translate(724 124) scale(.88)"/>
<use href="#wingID" x="529" y="125"/><use href="#wingID" x="662" y="125"/>
<path fill="#c68157" d="M615 124V61h84v122h-84Z"/><path fill="#ffe6b5" d="M620 63h60v90h-60z"/><path fill="#eeae75" d="M680 63h19v89h-19z"/>
<path fill="#527c78" d="M627 70q5-9 10 0v13h-10zM645 70q5-9 10 0v13h-10zM663 70q5-9 10 0v13h-10zM685 70l7-3v16h-7z"/>
<path d="M617 89h83m-82-28h83" stroke="#b9764e" stroke-width="4"/>
<path d="M619 92h61v33h-61z" fill="#ffedca"/><circle cx="650" cy="106" r="14" fill="#f7f5e2" stroke="#855b4b" stroke-width="3"/><path d="M650 97v9l6 3" stroke="#194c4a" stroke-width="2" fill="none" stroke-linecap="round"/>
<path fill="#387869" d="M611 60l24-21 15-22 17 21 35 22z"/><path d="M650 17l20 20 33 23h-25Z" fill="#19544e"/><path d="M611 60h93M650 18V5" stroke="#28534b" stroke-width="3"/><path fill="#ed764e" d="M651 6q14-6 26 1q-8 5-26 4z"/>
<path fill="#f5bb84" d="M599 135h111v56H599z"/><path d="M596 135l54-21 68 21z" fill="#da8754"/><path d="M591 139l59-21 58 21z" fill="#fff0c7"/><path stroke="#af7550" stroke-width="3" d="M596 139h109"/>
${times(5,i=>`<path fill="#41695e" stroke="#ffe9bc" stroke-width="4" d="M${604+i*19} 183v-28a8 8 0 1 1 16 0v28z"/>`)}
<path d="M0 189Q511 169 860 186v24H0Z" fill="#acd59c"/><path d="M650 180Q568 201 550 210H684L658 180" fill="#f5d8a5"/>
${grove(350,191,12,21,1.3,['#61af80','#539c74','#359678'])}${grove(699,188,10,21,1.4,['#39866a','#559c68','#509874'])}
<path d="M729 210Q805 142 860 168V210M330 210v-24q162-40 250 24Z" fill="#308165"/>
${grove(305,226,11,23,1.6,['#328569','#4a9771','#277264'])}${grove(760,214,7,20,2,['#266957','#186157','#267561'])}
<g fill="#125747"><path d="M860 0h-67q10 12 29 8q-6 11 9 14q5 9 17 12q-9 22 12 34Z"/></g>
<path d="M850 0q-11 30-62 25m53-22q-31 9-81 6" stroke="#22564d" fill="none" stroke-width="3"/>
${times(24,i=>`<ellipse cx="${757+r()*96}" cy="${r()*24}" rx="${3+r()*9}" ry="${2+r()*5}" fill="${['#3b8c64','#428d69','#6bac71','#266955'][i%4]}"/>`)}
<path d="M460 58q6-2 10 4q2-9 12-10m-32-7q6-2 9 3q2-6 9-7m32-9q4-1 7 3q2-6 9-7" stroke="#448681" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<rect width="860" height="210" filter="url(#textureID)" opacity=".105"/><rect width="860" height="210" fill="url(#veilID)"/>
</svg>`.replaceAll('ID',id)
}
