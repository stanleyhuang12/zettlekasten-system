// Serialized into a module worker in an opaque-origin sandbox by learning-runner.
// Pyodide is the real CPython/WebAssembly runtime, served from the pinned npm package.
export function pythonWorkerMain(){
  const send=self.postMessage.bind(self);let count=0;
  const log=text=>{if(count++<100)send({type:'log',text:String(text).slice(0,2000)});};
  self.onmessage=async({data:{code,tests,mode,runtimeURL}})=>{
    let loaded=false;
    try{
      send({type:'status',text:'Loading Python (Pyodide)…'});
      const {loadPyodide}=await import(runtimeURL+'pyodide.mjs');
      const py=await loadPyodide({indexURL:runtimeURL,stdout:()=>{},stderr:()=>{}});
      py.setStdout({batched:log});py.setStderr({batched:log});py.setStdin({error:true});
      loaded=true;send({type:'started'});
      const compile=py.runPython('lambda source: compile(source, "exercise.py", "exec")');
      const compiled=compile(code);
      if(mode==='compile'){send({type:'done',ok:true,text:'Syntax check passed. Your code has not been executed.'});return;}
      const scope=py.runPython('{"__name__": "__main__"}');
      const execute=py.runPython('lambda compiled, scope: exec(compiled, scope)');
      execute(compiled,scope);
      let passed=0;
      const check=py.runPython(`
import json as _athens_json

def _athens_check(expression, scope, expected):
    try:
        actual = eval(expression, scope)
        return _athens_json.dumps({"ok": actual == _athens_json.loads(expected), "actual": repr(actual)[:2000]})
    except BaseException as error:
        return _athens_json.dumps({"ok": False, "error": (type(error).__name__ + ": " + str(error))[:2000]})

_athens_check
`);
      if(mode==='check')for(const test of tests){
        const result=JSON.parse(check(test.expression,scope,test.expected));
        if(result.ok)passed++;
        send({type:'test',name:test.name,expected:test.expected,...result});
      }
      // Flush prints that did not end with a newline.
      py.runPython('import sys; sys.stdout.flush(); sys.stderr.flush()');
      send({type:'done',ok:mode!=='check'||passed===tests.length,text:mode==='check'?`${passed}/${tests.length} checks passed.`:'Run complete.'});
    }catch(error){send({type:'done',ok:false,text:loaded?String(error).slice(-6000):'Python could not load. Check that the Athens server is running and the Pyodide package is installed, then retry.'});}
  };
}
