/* Original schematic choice artwork, not bakery photographs or product promises.
 * Data stays in the team's menu; these small SVGs add no rendering dependency. */
(function (global) {
  'use strict';
  const fillings={chocolate:'#5B3625',ube:'#9371AD',vanilla:'#F1DFB9',mocha:'#9A7557',strawberry:'#D5969C'};
  const descriptions={flower:'Layered sugar-flower illustration with leaves',candle:'Single candle with a small flame',star:'Star on a slender support',heart:'Heart on a slender support',
    strawberry:'Berry with leaves and seeds',sprinkles:'A small cluster of colored sprinkles',macaron:'Two shells with a filling layer',birthday:'Birthday lettering on supports'};
  function source(kind,id) {
    let art='';
    if(kind==='filling' || kind==='flavor') {
      const color=kind==='filling'?fillings[id]||'#B9957B':({vanilla:'#E8C99E',chocolate:'#734A34',carrot:'#C99155'}[id]||'#E8C99E');
      art='<path fill="#FFF8F0" stroke="#7A6458" d="M10 17h44v36H10z"/><path fill="'+(kind==='flavor'?color:'#E8C99E')+'" d="M13 22h38v27H13z"/><path stroke="'+(kind==='filling'?color:'#FFF8F0')+'" stroke-width="5" d="M13 31h38m-38 10h38"/>';
    } else if(kind==='finish') {
      const textures={smooth:'',rustic:'<path d="m14 32 12-2 14 4 10-3M15 42l12-4 12 4 11-2"/>',ribbed:'<path d="M13 29h38m-38 6h38m-38 6h38m-38 6h38"/>',bark:'<path d="m18 24-2 9 4 9-2 11m12-29 3 10-4 9 2 10m12-29-2 8 4 11-1 10"/>',watercolor:'<path stroke-width="7" opacity=".4" d="m16 31 10 5 13-7 9 8M16 44l12-5 19 5"/>',marble:'<path d="m14 26 11 7-5 6 15 4 12 9m-16-27 14 9-6 6 12 5"/>'};
      art='<path fill="#F6E1DC" stroke="#7A6458" d="M11 22v24c0 10 42 10 42 0V22z"/><g stroke="#9A776E" stroke-width="1.5" fill="none">'+(textures[id]||'')+'</g><ellipse cx="32" cy="22" rx="21" ry="8" fill="#F6E1DC" stroke="#7A6458"/>';
    } else {
      const variants={
        candle:'<path fill="#F6E1DC" stroke="#7A6458" d="M26 24h12v32H26z"/><path stroke="#3B2418" d="M32 18v7"/><path fill="#E8833A" d="M32 5c-14 15-3 18 0 13 9 3 9-5 0-13z"/>',
        flower:'<g fill="#9AAA87"><ellipse cx="17" cy="43" rx="14" ry="5" transform="rotate(-25 17 43)"/><ellipse cx="47" cy="44" rx="14" ry="5" transform="rotate(25 47 44)"/></g><g fill="#E8A0B4" stroke="#C78782"><ellipse cx="32" cy="25" rx="10" ry="16"/><ellipse cx="32" cy="25" rx="10" ry="16" transform="rotate(60 32 32)"/><ellipse cx="32" cy="25" rx="10" ry="16" transform="rotate(120 32 32)"/></g><circle cx="32" cy="31" r="8" fill="#F6E1DC"/><circle cx="32" cy="31" r="3" fill="#D3AF69"/>',
        star:'<path stroke="#B5975E" stroke-width="2" d="M32 33v24"/><path fill="#D3AF69" d="m32 6 6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z"/>',
        heart:'<path stroke="#B5975E" stroke-width="2" d="M32 33v24"/><path fill="#E8A0B4" d="M32 43C-6 20 19-1 32 16 45-1 70 20 32 43z"/>',
        strawberry:'<path fill="#B84C4C" d="M13 23c-4 17 15 36 19 36s23-19 19-36c-4-15-34-15-38 0"/><path fill="#789166" d="m32 9 5 8 11-2-7 8 6 7-15-6-15 6 6-7-7-8 11 2z"/><g fill="#F1DFB9"><ellipse cx="23" cy="32" rx="1.3" ry="2"/><ellipse cx="40" cy="32" rx="1.3" ry="2"/><ellipse cx="32" cy="42" rx="1.3" ry="2"/><ellipse cx="26" cy="48" rx="1.3" ry="2"/><ellipse cx="36" cy="49" rx="1.3" ry="2"/></g>',
        macaron:'<path fill="#D6A6B9" stroke="#A27487" d="M10 28c0-22 44-22 44 0v5H10z"/><path fill="#FFF8F0" stroke="#A27487" d="M11 32h42v7H11z"/><path fill="#E3B7C9" stroke="#A27487" d="M10 38h44v6c-4 16-40 16-44 0z"/>',
        sprinkles:'<g stroke-width="4" stroke-linecap="round"><path stroke="#E8A0B4" d="m12 20 5 7m25 3 4 7m-14 7 5 6"/><path stroke="#9AAA87" d="m27 13 7 2m-16 26 7-5m21 12 6 3"/><path stroke="#D3AF69" d="m46 12-3 8m-17 5 3 8m-19 16 6-3"/></g>',
        birthday:'<path stroke="#B5975E" stroke-width="2" d="M20 32v25m24-25v25"/><path fill="#FFF8F0" stroke="#B5975E" d="M6 11h52v29H6z"/><text x="32" y="23" text-anchor="middle" font-size="9" font-family="Georgia">Happy</text><text x="32" y="34" text-anchor="middle" font-size="9" font-family="Georgia">Birthday</text>'
      }; art=variants[id]||variants.flower;
    }
    return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">'+art+'</svg>');
  }
  global.BuilderPreviews={source,description:id=>descriptions[id]};
})(window);
