'use strict';
document.getElementById('cards').innerHTML=window.FC_AR_GROUPS.map(g=>`<article><img src="${g.card}" alt="Tarjeta QR de ${g.title}"><h2>${g.title}</h2><p>${g.scenes.length} lugares disponibles en la app.</p><a href="${g.card}" download="FC-Explorer-${g.id}.png">Guardar tarjeta</a></article>`).join('');
document.getElementById('print').onclick=()=>window.print();
