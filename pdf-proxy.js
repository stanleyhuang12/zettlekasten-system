// Only proxy public paper hosts and PDF paths; never arbitrary local/network URLs.
export function paperPDFURL(value){
 try{const url=new URL(value);if(url.protocol!=='https:'||url.port||url.username||url.password)return null;
 if(['arxiv.org','export.arxiv.org'].includes(url.hostname)&&/^\/pdf\/(?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?(?:\.pdf)?$/.test(url.pathname))return url;
 if(url.hostname==='aclanthology.org'&&/^\/[a-zA-Z0-9.-]+\.pdf$/.test(url.pathname))return url;
 }catch{}return null;
}
export async function fetchPaperPDF(value,{fetcher=fetch}={}){
 let url=paperPDFURL(value);if(!url)throw Error('Unsupported PDF URL');
 for(let redirects=0;redirects<4;redirects++){
 const response=await fetcher(url,{redirect:'manual',signal:AbortSignal.timeout(25000)});
 if([301,302,303,307,308].includes(response.status)){url=paperPDFURL(new URL(response.headers.get('location'),url).href);if(!url)throw Error('Unsupported PDF redirect');continue;}
 if(!response.ok)throw Error('PDF host returned '+response.status);
 const limit=40*1024*1024;if(Number(response.headers.get('content-length'))>limit)throw Error('PDF is too large');
 const reader=response.body.getReader(),chunks=[];let size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw Error('PDF is too large');}chunks.push(Buffer.from(value));}
 const body=Buffer.concat(chunks);if(!body.subarray(0,1024).includes(Buffer.from('%PDF-')))throw Error('Host did not return a PDF');return body;
 }throw Error('Too many redirects');
}
