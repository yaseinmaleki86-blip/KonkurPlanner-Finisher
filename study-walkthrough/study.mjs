const id = (name) => document.getElementById(name);
const fa = new Intl.NumberFormat('fa-IR');
const progress = id('progress');
const reset = id('reset');
const sessions = id('sessions');
const biology = id('biology');
const chemistry = id('chemistry');
const review = id('review');
function render() {
  const net = (biology.checked ? 50 : 0) + (chemistry.checked ? 40 : 0);
  const reviewMinutes = review.checked ? 30 : 0;
  progress.value = net;
  progress.textContent = fa.format(net) + ' از ۹۰';
  id('report').textContent = 'مطالعهٔ خالص: ' + fa.format(net) +
    ' از ۹۰ دقیقه. لایتنر: ' + fa.format(reviewMinutes) + ' دقیقه، جدا از هدف مطالعه.';
  reset.disabled = !(net || reviewMinutes);
}
sessions.disabled = false;
sessions.addEventListener('change', render);
reset.addEventListener('click', () => {
  for (const choice of [biology, chemistry, review]) choice.checked = false;
  render();
  biology.focus();
});
render();
