'use client';

import Script from 'next/script';

// ChatGPT / OpenAI pixel. Loads on every page from the root layout.
export function OpenAIPixel() {
  return (
    <Script id="openai-pixel" strategy="afterInteractive">
      {`!function(w,d,s,u){if(w.oaiq)return;var q=function(){q.q.push(arguments)};q.q=[];w.oaiq=q;var j=d.createElement(s);j.async=1;j.src=u;var f=d.getElementsByTagName(s)[0];f.parentNode.insertBefore(j,f)}(window,document,"script","https://bzrcdn.openai.com/sdk/oaiq.min.js");oaiq("init",{pixelId:"KZ8Be5PtsLp2gzGGCgzSWv",debug:true});`}
    </Script>
  );
}
