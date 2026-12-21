import { isPressable } from './haptics';

describe('isPressable', () => {
  it('ticks for a button, a link, a chip and what is inside them', () => {
    document.body.innerHTML = `<button id="b"><span id="in">x</span></button><a id="a" href="#">a</a><div id="t" class="tap">t</div>`;
    for (const id of ['b', 'in', 'a', 't']) expect(isPressable(document.getElementById(id))).toBe(true);
  });

  it('stays still for plain text and a disabled button', () => {
    document.body.innerHTML = `<p id="p">text</p><button id="d" disabled>no</button>`;
    expect(isPressable(document.getElementById('p'))).toBe(false);
    expect(isPressable(document.getElementById('d'))).toBe(false);
    expect(isPressable(null)).toBe(false);
  });
});
