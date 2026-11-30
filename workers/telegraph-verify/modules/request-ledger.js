// Share successful ledger observations only within one request, for at most
// ten seconds. No verdict, missing record, error, log search or moving state is
// cached. Provider URL and exact method/parameters are part of every key.
export function requestLedger(transport) {
  const records=new Map();
  const eligible=([method,params])=>
    method==='eth_chainId'&&params.length===0 ||
    ['eth_getTransactionReceipt','eth_getTransactionByHash'].includes(method)&&params.length===1&&/^0x[0-9a-f]{64}$/i.test(params[0]) ||
    method==='eth_getBlockByNumber'&&params.length===2&&/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(params[0])&&params[1]===false;
  return async(url,calls)=>{
    const keys=calls.map(call=>eligible(call)?JSON.stringify([url,...call]):null);
    const rows=keys.map(key=>{
      const hit=key&&records.get(key),age=hit?Date.now()-hit.at:Infinity;
      return hit&&age>=0&&age<10000?structuredClone(hit.row):null;
    });
    const missing=calls.map((call,i)=>rows[i]?null:i).filter(i=>i!==null);
    if(missing.length){
      const fresh=await transport(url,missing.map(i=>calls[i]));
      if(!Array.isArray(fresh)||fresh.length!==missing.length)throw Object.assign(new Error('Ledger batch cardinality mismatch.'),{status:502});
      for(let j=0;j<missing.length;j++){
        const i=missing[j],row=fresh[j];rows[i]=row;
        if(keys[i]&&row&&!row.error&&row.result!=null){
          if(records.size>=128)records.delete(records.keys().next().value);
          records.set(keys[i],{at:Date.now(),row:structuredClone(row)});
        }
      }
    }
    return rows;
  };
}
