// Balanced/tuned scoring across Email, Checks, Wallets
export function clamp01(x){ return Math.max(0, Math.min(1, x)); }

export function scoreEmail({ text='' }){
  const urls = (text.match(/https?:\/\/[^\s)]+/gi) || []).slice(0,50);
  const hosts = urls.map(u=>{ try{ return new URL(u).hostname.toLowerCase(); }catch(e){ return ''; } });

  const mentionsGov = /(dmv|txdmv|irs|social security|uscis|usps|dot)/i.test(text);
  const anyNonGovLink = hosts.some(h => h && !/\.gov$|\.mil$/.test(h));
  const usesShortener = hosts.some(h => /(bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|cutt\.ly)/i.test(h));

  const urgency = /(immediately|urgent|final notice|suspend|48 hours|enforcement|penalty|fine)/i.test(text) ? 1.0 : 0.2;
  const links = clamp01(urls.length/2);
  const credentialAsk = /(password|passcode|otp|verification code|ssn|bank|driver.?license|payment|card)/i.test(text) ? 1.0 : 0.2;
  const threatLang = /(prosecute|suspend|revok(e|ed)|warrant|collections|lien)/i.test(text) ? 0.9 : 0.2;
  const spoofSignals = /(from:|sender:).*(txdmv|dmv|irs|paypal|apple|amazon)/i.test(text) ? 0.7 : 0.3;

  const govImpersonation = (mentionsGov && anyNonGovLink) ? 1.0 : (mentionsGov ? 0.6 : 0.1);
  const obfuscation = usesShortener ? 0.8 : 0.2;

  const w = {
    govImpersonation: 0.30,
    credentialAsk:    0.22,
    urgency:          0.18,
    threatLang:       0.12,
    spoofSignals:     0.08,
    links:            0.06,
    obfuscation:      0.04
  };

  const f = { govImpersonation, credentialAsk, urgency, threatLang, spoofSignals, links, obfuscation };
  const composite = Object.keys(w).reduce((s,k)=> s + w[k]*f[k], 0);
  const score = Math.round(100 * composite);

  const components = [
    { label:'Gov Impersonation', value: Math.round(100*w.govImpersonation*f.govImpersonation) },
    { label:'Sensitive Requests', value: Math.round(100*w.credentialAsk*f.credentialAsk) },
    { label:'Urgency/Pressure', value: Math.round(100*w.urgency*f.urgency) },
    { label:'Threatening Language', value: Math.round(100*w.threatLang*f.threatLang) },
    { label:'Spoofing Signals', value: Math.round(100*w.spoofSignals*f.spoofSignals) },
    { label:'Link Density', value: Math.round(100*w.links*f.links) },
    { label:'Obfuscation', value: Math.round(100*w.obfuscation*f.obfuscation) },
  ];

  const flags = buildFlags([
    ['govImpersonation', govImpersonation],
    ['credentialAsk', credentialAsk],
    ['urgency', urgency],
    ['threatLang', threatLang],
    ['spoofSignals', spoofSignals],
    ['links', links],
    ['obfuscation', obfuscation]
  ]);

  return { score, components, flags };
}

export function scoreChecks({ abaChecksumOk, edgeDensity=0, ocrText='' }){
  const f = {
    routingMismatch: abaChecksumOk ? 0.1 : 0.8,
    micrAnomaly: /[IL1]{3,}|[^0-9\s]{2,}/.test(ocrText) ? 0.6 : 0.2,
    signatureBreaks: clamp01(edgeDensity),
    payeeOverwrite: /payee|to the order of.*(over|strike|alter)/i.test(ocrText) ? 0.6 : 0.2,
    dateTamper: /(202[0-9]).*(202[0-9]).*rewrite|alter/i.test(ocrText) ? 0.5 : 0.2,
    amountMismatch: /(amount|dollar).*mismatch|corrected/i.test(ocrText) ? 0.7 : 0.2,
  };
  const w = { routingMismatch:0.22, micrAnomaly:0.18, signatureBreaks:0.20, payeeOverwrite:0.14, dateTamper:0.12, amountMismatch:0.14 };
  const composite = Object.keys(w).reduce((s,k)=> s + w[k]*f[k], 0);
  const score = Math.round(100*composite);
  const components = Object.keys(w).map(k => ({ label: labelMap[k], value: Math.round(100*w[k]*f[k]) }));
  const flags = buildFlags([
    ['routingMismatch', f.routingMismatch],
    ['micrAnomaly', f.micrAnomaly],
    ['signatureBreaks', f.signatureBreaks],
    ['payeeOverwrite', f.payeeOverwrite],
    ['dateTamper', f.dateTamper],
    ['amountMismatch', f.amountMismatch]
  ]);
  return { score, components, flags };
}

export function scoreWallets({ addresses=[], networks=[] }){
  const addrCount = addresses.filter(Boolean).length;
  const multiAddr = clamp01((addrCount-1)/4);
  const exoticNets = networks.filter(n => ['Tron','Chainlink','Binance'].includes(n)).length;
  const exoticRisk = clamp01(exoticNets/3);
  const btcEth = networks.some(n=>['Bitcoin','Ethereum'].includes(n)) ? 0.4 : 0.2;
  const lowTraceNets = networks.filter(n=>['Tron','Binance','Polygon'].includes(n)).length;
  const traceability = clamp01(lowTraceNets/3);
  const formatErrors = addresses.some(a => a.length<26) ? 0.4 : 0.1;

  const w = { multiAddr:0.25, exoticRisk:0.22, btcEth:0.12, traceability:0.26, formatErrors:0.15 };
  const f = { multiAddr, exoticRisk, btcEth, traceability, formatErrors };
  const composite = Object.keys(w).reduce((s,k)=> s + w[k]*f[k], 0);
  const score = Math.round(100 * composite);

  const components = [
    { label:'Multiple Addresses', value: Math.round(100*w.multiAddr*f.multiAddr) },
    { label:'Higher-Risk Networks', value: Math.round(100*w.exoticRisk*f.exoticRisk) },
    { label:'BTC/ETH Baseline', value: Math.round(100*w.btcEth*f.btcEth) },
    { label:'Traceability Difficulty', value: Math.round(100*w.traceability*f.traceability) },
    { label:'Format Irregularities', value: Math.round(100*w.formatErrors*f.formatErrors) },
  ];
  const flags = buildFlags([
    ['multiAddr', f.multiAddr],
    ['exoticRisk', f.exoticRisk],
    ['traceability', f.traceability],
    ['formatErrors', f.formatErrors]
  ]);
  return { score, components, flags };
}

const labelMap = {
  routingMismatch: 'Routing # mismatch',
  micrAnomaly: 'MICR font anomaly',
  signatureBreaks: 'Signature stroke breaks',
  payeeOverwrite: 'Payee overwrite',
  dateTamper: 'Date tampering',
  amountMismatch: 'Amount mismatch',
};

function buildFlags(entries){
  return entries
    .sort((a,b)=> b[1]-a[1])
    .map(([name,val]) => ({
      level: val >= 0.66 ? 'high' : val >= 0.33 ? 'medium' : 'low',
      text: prettyName(name)
    }));
}

function prettyName(key){
  const m = {
    govImpersonation:'Government impersonation (non-.gov link)',
    credentialAsk:'Sensitive credential/payment request',
    urgency:'Urgency/pressure tactics',
    threatLang:'Threatening language',
    spoofSignals:'Possible spoofing signals',
    links:'High link density',
    obfuscation:'Link shortener / obfuscation',

    multiAddr:'Multiple wallet addresses',
    exoticRisk:'Higher-risk networks selected',
    traceability:'Reduced traceability networks',
    formatErrors:'Address format irregularities',

    routingMismatch: 'Routing number mismatch/invalid',
    micrAnomaly: 'MICR/character anomalies',
    signatureBreaks: 'Signature stroke irregularities',
    payeeOverwrite: 'Possible payee overwrite',
    dateTamper: 'Date appears altered',
    amountMismatch: 'Amount inconsistency'
  };
  return m[key] || key;
}
