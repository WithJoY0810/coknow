const bot=(m='calm',id='z')=>`<svg class="buddy ${m}" viewBox="0 0 260 222" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs><linearGradient id="shell_Q" x1=".33" y1=".08" x2=".72" y2="1"><stop stop-color="white"/><stop offset=".58" stop-color="#f7fffe"/><stop offset=".85" stop-color="#d6e9e9"/><stop offset="1" stop-color="#92babd"/></linearGradient>
<linearGradient id="cap_Q" x2=".7" y2="1"><stop stop-color="#a5ffe2"/><stop offset=".49" stop-color="#38d1ae"/><stop offset="1" stop-color="#02816e"/></linearGradient>
<linearGradient id="glass_Q" x1=".3" y1="0" x2=".5" y2="1"><stop stop-color="#427176"/><stop offset=".4" stop-color="#123f45"/><stop offset="1" stop-color="#032931"/></linearGradient>
<radialGradient id="light_Q"><stop stop-color="#46dabb" stop-opacity=".6"/><stop offset="1" stop-color="#36e7b8" stop-opacity="0"/></radialGradient>
</defs>
<g class="bob">
<path fill="#107e74" d="M91 137h78v34H91z"/>
<path d="M85 154C81 173 90 208 127 211C165 214 183 166 169 149Z" fill="url(#shell_Q)"/>
<path d="M117 177Q123 177 128 168Q128 175 139 178Q128 180 127 190Q126 180 117 177" fill="#0db597"/>
<path d="M80 151C56 151 40 197 61 196Q81 195 87 168Q90 153 80 151Z" fill="url(#shell_Q)" stroke="#d8e9e6"/>
<g class="wave"><path d="M169 159C163 151 170 142 180 141C192 139 201 115 211 120C232 131 202 175 182 169Q174 168 169 159Z" fill="url(#shell_Q)" stroke="#c0e1df"/></g>
<g transform="rotate(-5 130 107)">
<path d="M131 57Q126 29 142 16" fill="none" stroke="#108c79" stroke-width="6" stroke-linecap="round"/>
<path d="M130 38Q93 36 99 10Q131 11 130 38" fill="url(#cap_Q)"/><path d="M131 33Q129 3 168 5Q162 34 131 33" fill="url(#cap_Q)"/>
<rect x="38" y="86" width="46" height="54" rx="21" fill="url(#cap_Q)"/><rect x="181" y="86" width="40" height="54" rx="20" fill="url(#cap_Q)"/>
<rect x="42" y="97" width="6" height="25" rx="3" fill="#aff9e8" opacity=".6"/>
<path d="M51 101Q51 42 121 41H140Q207 41 207 106Q207 165 131 165Q51 165 51 101Z" fill="url(#shell_Q)" stroke="#d9eeeb" stroke-width="1"/>
<path d="M72 75Q89 50 127 49" stroke="#fff" stroke-linecap="round" stroke-width="6" fill="none"/>
<rect x="64" y="69" width="130" height="78" rx="37" fill="#adcaca"/>
<rect x="66" y="72" width="126" height="73" rx="35" fill="url(#glass_Q)"/>
<path d="M77 95Q85 78 109 79" stroke="#fff" opacity=".23" stroke-width="4" stroke-linecap="round" fill="none"/>
<ellipse cx="127" cy="139" rx="52" ry="7" fill="url(#light_Q)" opacity=".64"/>
<g class="eyes" fill="#85ffe2">
${m==='happy'?'<path d="M97 110q7-18 14 0m35 0q7-18 14 0" fill="none" stroke="#a0ffec" stroke-linecap="round" stroke-width="6"/>':'<rect x="98" y="93" width="13" height="23" rx="6.5"/><rect x="147" y="93" width="13" height="23" rx="6.5"/>'}</g>
<path d="M122 117Q129 126 136 117" stroke="#88f4dd" stroke-width="4" fill="none" stroke-linecap="round"/><g fill="#fca59c"><ellipse cx="91" cy="119" rx="7" ry="3.2"/><ellipse cx="166" cy="119" rx="7" ry="3.2"/></g>
</g></g></svg>`.replaceAll('_Q','_'+id)
