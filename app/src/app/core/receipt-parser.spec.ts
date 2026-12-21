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

  it('reads an Aziza till receipt with a discount line and a card payment line', () => {
    const text = [
      'AZIZA',
      'ARIANA CITE MILAHA - NUM VERT 80102080',
      'JAVEL PARFUME CITRON = 5,430',
      'REMISE -26,50% = -1,440',
      'OEUFS 30 J/O = 12,990',
      'POMME DE TERRE EM 1225x 2.480 = 3,038',
      'TIMBRE LOI FIN.2022 = 0,100',
      'Total 53.352',
      'Carte Bancaire : 53.352',
      '21/12/2026 14:45 Caissier 1',
    ].join('\n');
    expect(parseReceipt(text)).toEqual({ store: 'Aziza', total: 53.352, day: '2026-12-21', time: '14:45' });
  });

  it('marks an approved card slip as a card slip of the same purchase', () => {
    const text = 'UBCI\nAZIZA CITE MILAHA\nARIANA\nTerminal: 1234567890123\nTYPE:Debit Mastercard\nAchat\nDate: 21.12.26-14:48:25\nN Aut: 100001\nMontant:53,352 TND\nTRANSACTION\nAPPROUVEE\n***TICKET CLIENT***';
    expect(parseReceipt(text)).toEqual({ kind: 'card', store: 'Aziza', total: 53.352, day: '2026-12-21', time: '14:48' });
  });

  it('marks a declined card slip', () => {
    const text = 'UBCI\nTRANSACTION REJETEE\nErreur Connexion\nTerminal:1234567890123\nDate:21.12.26-14:48:00\nMontant:53,352 TND';
    expect(parseReceipt(text).kind).toBe('rejected');
  });

  it('marks a cash machine slip as a withdrawal', () => {
    const text = "ATTIJARI BANK\nRETRAIT D'ARGENT\nDATE HEURE GAB TRANSAC\n21/12/26 14:52:09 000000001 000001\nMONTANT (TND) :50.000\nAUTORISATION : 100002";
    expect(parseReceipt(text)).toEqual({ kind: 'withdrawal', total: 50, day: '2026-12-21', time: '14:52' });
  });
});
