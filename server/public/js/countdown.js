var timeleft = 5;
window.onload = function (){

        var url=document.location.href;
        var href;
        if(url.indexOf("?")!=-1){
            var urlParams=parseURLParams(url);
            href = urlParams && urlParams.url && urlParams.url[0];
        }
        // only forward to web pages (the parameter comes from the page's URL)
        if(!href || !/^https?:\/\//i.test(href)){
            href="/";
        }

        var counter = document.getElementById("countdowntimer");
        function show() {
            var link = document.createElement("a");
            link.href = href;
            link.textContent = "hier";
            counter.textContent = "Solltest du in " + timeleft + " Sekunden nicht weitergeleitet werden, klicke ";
            counter.appendChild(link);
            counter.appendChild(document.createTextNode("."));
        }
        show();

        var downloadTimer = setInterval(function (){
            if(timeleft > 0) {
                timeleft--;
            }
            show();
            if(timeleft <= 0) {
                clearInterval(downloadTimer);
                document.location.href = href;
            }
        },1000);
};

function parseURLParams(url) {
    var queryStart = url.indexOf("?") + 1,
        queryEnd   = url.indexOf("#") + 1 || url.length + 1,
        query = url.slice(queryStart, queryEnd - 1),
        pairs = query.replace(/\+/g, " ").split("&"),
        parms = {}, i, n, v, nv;

    if (query === url || query === "") return;

    for (i = 0; i < pairs.length; i++) {
        nv = pairs[i].split("=", 2);
        n = decodeURIComponent(nv[0]);
        v = decodeURIComponent(nv[1]);

        if (!parms.hasOwnProperty(n)) parms[n] = [];
        parms[n].push(nv.length === 2 ? v : null);
    }
    return parms;
}