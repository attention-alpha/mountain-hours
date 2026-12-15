const dict = {
  ja: {
    compare:'同じ場所で画面を見比べる ↗',title:'山頂を歩く', hall:'久須志神社', ridge:'火口への道', rim:'お鉢',over:'大内院',east:'御来光',shop:'山頂売店',
    views:'場所を移動', sky:'空と季節',hint:'ドラッグで見回す · WASD で歩く',start:'火口まで歩く',again:'神社から歩く',resume:'歩き続ける',stop:'立ち止まる',
    storm:'雷雨',sunrise:'朝焼け',day:'昼',sunset:'夕暮れ',night:'星空',cycle:'昼夜サイクル',snow:'雪景色',sound:'音を出す',mute:'音を消す',
    back:'閉じる',focus:'進行方向を向く',standard:'この場所を登山版で開く ↗',credits:'この体験について',load:'山頂の風景を準備中',error:'山頂の風景を読み込めませんでした',
    notice:'吉田口から火口までの一人用の試作です。地形には歩行用の調整を加えています。建物や天候、積雪は再現イメージです。雷雨の場面では稲光が発生します。実地のナビゲーションには使えません。'
  },
  zh: {
    compare:'同机位画面对照 ↗',title:'山顶漫步',hall:'久须志神社',ridge:'火口山脊',rim:'火山口',over:'大内院',east:'御来光',shop:'山顶商店',
    views:'前往',sky:'天色与季节',hint:'拖动环顾 · WASD 行走',start:'自动走到火山口',again:'从神社重新走',resume:'继续走',stop:'停下',
    storm:'雷雨',sunrise:'朝霞',day:'白昼',sunset:'夕照',night:'星空',cycle:'昼夜循环',snow:'积雪',sound:'打开声音',mute:'静音',
    back:'关闭',focus:'视角回正',standard:'在登山版里看同一位置 ↗',credits:'关于体验版',load:'正在准备山顶景色',error:'未能加载山顶场景',
    notice:'吉田口到火山口的单人试作。步行区域经过调整，建筑、天气与积雪为模拟。雷雨场景有闪电。仅供观景，不能用于实地导航。'
  },
  en: {
    compare:'Compare the same views ↗',title:'Summit walk',hall:'Kusushi Shrine',ridge:'Rim trail',rim:'Crater rim',over:'Dainai-in',east:'Sunrise',shop:'Summit shops',
    views:'Go to',sky:'Sky & season',hint:'Drag to look · WASD to walk',start:'Walk to the rim',again:'Start at the shrine',resume:'Keep walking',stop:'Pause walk',
    storm:'Thunderstorm',sunrise:'Dawn',day:'Daylight',sunset:'Sunset',night:'Starlight',cycle:'Day & night',snow:'Snow',sound:'Enable audio',mute:'Mute',
    back:'Close',focus:'Face forward',standard:'Open this view in the full hike ↗',credits:'About this walk',load:'Preparing the summit',error:'Could not load the summit',
    notice:'A solo study of the walk from the Yoshida summit to the crater. Terrain is graded for walking. Buildings, weather and snow are approximate. The storm has flashes of lightning. Do not use for navigation.'
  },
};
export const $=id=>document.getElementById(id);
const brand={ja:'山の時',en:'Mountain Hours',zh:'山时'};
export function get(k){return dict[$('lang').value][k]}
export function title(id,k){
  $(id).title=get(k);$(id).setAttribute('aria-label',get(k));
}
export function applyLocale(){
  document.documentElement.lang=$('lang').value;
  for(const id of ['title','compare','views','sky','hint','standard','credits','notice'])$(id).textContent=get(id);
  for (const [id,k] of Object.entries({menu:'title',focus:'focus',back:'back',light:'sky',view:'title'}))title(id,k);
  document.title=brand[$('lang').value]+' · Fuji · '+get('title');
  $('status').textContent=get('load');
  $('exit').textContent=get('standard');
  $('exit').href='../?lang='+$('lang').value;
}
export function locale(){
  let l=new URLSearchParams(location.search).get('lang');
  try{l||=localStorage.getItem('fuji.lang')}catch{}
  $('lang').value=Object.hasOwn(dict,l)?l:'ja';
  applyLocale();
}
