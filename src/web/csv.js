// Quote for CSV syntax independently of spreadsheet formula protection.
function csvField51(value, quoteAll=false){
 const text=String(value??'')
 const number=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)
 const risky=/^[\s\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]*[=+\-@＝＋－＠]/u.test(text)||/^[\t\r\n]/.test(text)
 const safe=risky&&!number?"'"+text:text
 return quoteAll||/[",;\r\n\t]/.test(safe)?'"'+safe.replaceAll('"','""')+'"':safe
}
function csvRow51(row,quoteAll=false){
 return row.map(value=>csvField51(value,quoteAll)).join(',')
}
