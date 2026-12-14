// Contains settings from BG fn `get_settings`
var optionalSettings = {};

// Click handler for loading different tabs
function tabLoad() {
    $("#desktopnav > a, #mobilenav > div > a").click(function(event) {

        // Remove highlight of current tab and
        // highlight tab, which is about to be shown
        $("#desktopnav > a, #mobilenav > div > a").removeClass();

        $(this).addClass("active");

        // Hide the current tab
        $(".options").hide();

        // Get data: what tab should we show
        //           what scripts should we execute
        var target = event.target;
        var scripts = target.dataset.scripts;
        var pageName = target.dataset.page;

        // Finally, show the chosen tab
        $("#" + pageName).show();

        // Load requested tab's scripts and localize tab
        scripts.split(" ").forEach(function(scriptToLoad) {
            // CSP blocks eval, which $().append(scriptTag) uses
            var loadedScripts = document.querySelectorAll("script");
            var allowScriptToBeLoaded = true;

            var baseURL = chrome.runtime.getURL("");
            var scriptURL = baseURL + scriptToLoad;

            for (var loadedScript of loadedScripts) {
                if (loadedScript.src === scriptURL) {
                    allowScriptToBeLoaded = false;
                    break;
                }
            }

            if (allowScriptToBeLoaded) {
                var s = document.createElement("script");
                s.src = scriptURL;
                document.getElementById("content").appendChild(s);
            }
        });
    });

    // Display responsive tab menu
    $("#toggletabs").click(function() {
        $(this).toggleClass("expanded").siblings("div").slideToggle();
    });

    // Show general tab by default
    if ($("#toggletabs").is(":visible")) {
        $("#mobilenav > div > a:first-child").click();
    } else {
        $("#desktopnav > a:first-child").click();
    }
}

// Shows options, which are available for specific browsers
// and localize Options page
function afterTabLoad() {
    // Hide advanced settings
    if (optionalSettings && !optionalSettings.show_advanced_options) {
        $(".advanced").hide();
    }
    if (SAFARI) {
        $(".chrome-only").hide();
    } else {
        $(".safari-only").hide();
    }
    localizePage();
}

// Scale page, when running on high-DPI display
function scaleToFit() {
    if (screen.availWidth > 1440) {
        $("body").css("zoom", "125%");
    }
}

// Display version number of CatBlock
function displayVersionNumber() {
    var versionNumber = chrome.runtime.getManifest().version;
    $("#version_number").text("CatBlock " + versionNumber);
}

// Display translators, who translated CatBlock
function displayTranslationCredit() {
    if (determineUserLanguage() !== "en") {
        var translators = [];
        var xhr = new XMLHttpRequest();
        xhr.open("GET", chrome.runtime.getURL("translators.json"), true);
        xhr.overrideMimeType("application/json");
        xhr.onload = function() {
            var text = JSON.parse(this.responseText);
            var lang = navigator.language;
            for (var id in text) {
                if (!SAFARI) {
                    if (id === lang) {
                        for (var translator in text[id].translators) {
                            var name = text[id].translators[translator].credit;
                            translators.push(" " + name);
                        }
                    } else {
                        for (var translator in text[id].translators) {
                            var lang = lang.toLowerCase();
                            if (id === lang) {
                                var name = text[lang].translators[translator].credit;
                                translators.push(" " + name);
                            }
                        }
                    }
                } else {
                    if (lang.substring(0, 2) === id) {
                        for (var translator in text[id].translators) {
                            var name = text[id].translators[translator].credit;
                            translators.push(" " + name);
                        }
                    } else {
                        for (var translator in text[id].translators) {
                            if (id === lang) {
                                var name = text[lang].translators[translator].credit;
                                translators.push(" " + name);
                            }
                        }
                    }
                }
            }
            $("#translator_credit").text(translate("translator_credit"));
            $("#translator_names").text(translators.toString());
        };
        xhr.send();
    }
}

$(document).ready(function() {
    BGcall("is_adblock_paused", function(paused) {
        var link = document.querySelector("link[rel*='icon']") || document.createElement('link');
        link.type = 'image/x-icon';
        link.rel = 'shortcut icon';
        if(paused){
            link.href = '../img/ISAdd-Off.png';
            document.getElementById("logoIndex").src = "../img/ISAdd-Off.png";
            document.getElementById("logoIndex1").src = "../img/ISAdd-Off.png";
        } else {
            link.href = '../img/ISAdd-On.png';
            document.getElementById("logoIndex").src = "../img/ISAdd-On.png";
            document.getElementById("logoIndex1").src = "../img/ISAdd-On.png";
        }
        document.getElementsByTagName('head')[0].appendChild(link);
    });

    // Listens for message from CatBlock content script asking to load jQuery.
        chrome.runtime.onMessage.addListener(
            function(request, sender, sendResponse) {
                if (request.action === "pause_adblock") {
                    console.log("hier");
                    var link = document.querySelector("link[rel*='icon']") || document.createElement('link');
                    link.type = 'image/x-icon';
                    link.rel = 'shortcut icon';
                    if(request.status=="off"){
                        link.href = '../img/ISAdd-Off.png';
                        document.getElementById("logoIndex").src = "../img/ISAdd-Off.png";
                        document.getElementById("logoIndex1").src = "../img/ISAdd-Off.png";
                    } else {
                        link.href = '../img/ISAdd-On.png';
                        document.getElementById("logoIndex").src = "../img/ISAdd-On.png";
                        document.getElementById("logoIndex1").src = "../img/ISAdd-On.png";
                    }
                    document.getElementsByTagName('head')[0].appendChild(link);
                }
            }
        );

    BGcall("get_settings", function(settings) {
        optionalSettings = settings;
        tabLoad();
        afterTabLoad();
        scaleToFit();
        displayVersionNumber();
        displayTranslationCredit();
        // When init is complete, show the content of the page
        $("body").fadeIn();
    });
});

