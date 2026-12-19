import {getLlama,LlamaCompletion,LlamaLogLevel} from 'node-llama-cpp'
import {createInterface} from 'node:readline'
const modelPath=process.env.PULSELAB_MODEL || 'qwen35.gguf'
const send=data=>console.log('PULSE'+JSON.stringify(data))
let engine,model,ctx,activeId,abort,last=-1
process.stdin.on("end",()=>abort?.abort())
async function init(){
 for(const gpu of ['vulkan',false])try{
 engine=await getLlama({gpu,build:'never',skipDownload:true,logLevel:LlamaLogLevel.error})
 model=await engine.loadModel({modelPath,loadSignal:abort.signal,onLoadProgress:p=>{let progress=Math.floor(p*20)*5;if(progress!==last){last=progress;send({id:activeId,progress})}},gpuLayers:gpu?28:0})
 ctx=await model.createContext({contextSize:4096,batchSize:256})
 console.error('backend',engine.gpu);return
 }catch(e){console.error(e.message);if(!gpu)throw e;await model?.dispose();await engine?.dispose()}
}
async function reply({messages,format}){
 if(!ctx)await init()
 send({id:activeId,progress:100})
 const seq=ctx.getSequence(),llm=new LlamaCompletion({contextSequence:seq})
 try{
 let prompt=messages.map(({role,content})=>'<|im_start|>'+role+'\n'+content.replaceAll('<|','＜|')+'<|im_end|>\n').join('')+'<|im_start|>assistant\n<think>\n\n</think>\n\n'
 const tokens=model.tokenize(prompt,true)
 if(tokens.length>3480)throw Error('近期对话太长，请新建对话或缩短需求。')
 const grammar=format?await engine.createGrammarForJsonSchema(format):undefined
 let text=await llm.generateCompletion(tokens,{signal:abort.signal,temperature:.1,maxTokens:format?440:210,grammar,customStopTriggers:['<|im_end|>','<|endoftext|>']})
 return text.trim()
 }finally{llm.dispose();seq.dispose()}
}
for await(const line of createInterface({input:process.stdin})){
 let id
 try{let msg=JSON.parse(line);id=activeId=msg.id;abort=new AbortController();send({id,content:await reply(msg)})}catch(e){send({id,error:e.message})}
}
await ctx?.dispose();await model?.dispose();await engine?.dispose()
