import { parseReceipt } from './receipt-parser';

describe('parseReceipt', () => {
  it('reads an Aziza ticket, ignoring the cash given and the change', () => {
    const text = [
      'AZIZA',
      '15/12/2026 12:15',
      'THON 400G 8,900',
      'LAIT 1L X2 2,900',
      'OEUFS X6 2,100',
      'TOMATE CONC. 2,100',
      'PATES 500G 1,250',
      'EAU 1,5L X2 1,200',
      'TOTAL TTC 18,450',
      'ESPECES 20,000',
      'RENDU 1,550',
    ].join('\n');
    expect(parseReceipt(text)).toEqual({ store: 'Aziza', total: 18.45, day: '2026-12-15', time: '12:15' });
  });

  it('prefers "net à payer" over the subtotal and the discount', () => {
    const text = 'Magasin General\nSOUS TOTAL 45,200\nREMISE FIDELITE 1,000\nNET A PAYER 44,200\nCB 44,200\n12-12-26 18H05';
    expect(parseReceipt(text)).toEqual({ store: 'MG', total: 44.2, day: '2026-12-12', time: '18:05' });
  });

  it('takes the amount on the next line when the total is alone', () => {
    expect(parseReceipt('CARREFOUR MARKET\nTOTAL\n32.750\nMERCI').total).toBe(32.75);
    expect(parseReceipt('CARREFOUR MARKET\nTOTAL\n32.750').store).toBe('Carrefour Market');
  });

  it('reads thousands', () => {
    expect(parseReceipt('MONOPRIX\nNET A PAYER 1 295,000').total).toBe(1295);
  });

  it('falls back to the largest amount', () => {
    expect(parseReceipt('Café Ali\nEXPRESS 1,500\nCAPUCIN 2,200\n3,700')).toEqual({ total: 3.7 });
  });

  it('pads amounts the OCR cut short', () => {
    expect(parseReceipt('GEANT\nTOTAL 12,5').total).toBe(12.5);
  });

  it('returns nothing for text that is not a receipt', () => {
    expect(parseReceipt('hello world')).toEqual({});
  });
});
