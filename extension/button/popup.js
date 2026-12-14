//the tab object, which contains |id| and |url| (stored as unicodeUrl) of the current tab
var tab = null;

$(function() {
    localizePage();

    // Set menu entries appropriately for the selected tab.
    $(".menu-entry, .menu-status, .separator").hide();

    chrome.runtime.getBackgroundPage(function(BG) {
        BG.getCurrentTabInfo(function(info) {
            // Cache tab object for later use
            if (!SAFARI) {
                tab = info.tab;
            } else {
                tab = safari.application.activeBrowserWindow.activeTab;
                tab.unicodeUrl = new parseURI(tab.url).href;
            }

            var paused = BG.adblock_is_paused();
            var shown = {};

            function show(L) { L.forEach(function(x) { shown[x] = true; }); }
            function hide(L) { L.forEach(function(x) { shown[x] = false; }); }

            show(["div_options", "separator2"]);

            if (paused) {
                document.getElementById("picture").src = "../img/ISAdd-Off.png";
                show(["div_status_paused", "separator0","div_paused_adblock", "div_options"]);
            } else if (info.disabled_site) {
                document.getElementById("picture").src = "../img/ISAdd-On.png";
                show(["div_status_disabled", "separator0", "div_pause_adblock",
                      "div_options"]);
            } else if (info.whitelisted) {
                document.getElementById("picture").src = "../img/ISAdd-On.png";
                show(["div_status_whitelisted","div_enable_adblock_on_this_page",
                      "separator0", "div_pause_adblock", "separator1", "div_show_resourcelist",
                      "div_options", "div_help_hide_start"]);
            } else {
                document.getElementById("picture").src = "../img/ISAdd-On.png";
                show(["div_pause_adblock", "div_options",
                      "block_counts"]);

                var page_count = info.tab_blocked || "0";
                $("#page_blocked_count").text(page_count);
                $("#total_blocked_count").text(info.total_blocked);
            }

            var host = new parseURI(tab.unicodeUrl).hostname;
            var advanced_option = BG.get_settings().show_advanced_options;
            var eligible_for_undo = !paused && (info.disabled_site || !info.whitelisted);
            var url_to_check_for_undo = info.disabled_site ? undefined : host;

            if (eligible_for_undo &&
                BG.count_cache.getCustomFilterCount(url_to_check_for_undo)) {
                show(["div_undo", "separator0"]);
            }

            if (SAFARI || !advanced_option || !tab.id) {
                hide(["div_show_resourcelist"]);
            }

            if ((SAFARI && !advanced_option) || !tab.id) {
                hide(["div_report_an_ad", "separator1"]);
            }

            if (host === "www.youtube.com" &&
                /channel|user/.test(tab.unicodeUrl) &&
                /ab_channel/.test(tab.unicodeUrl) &&
                eligible_for_undo &&
                BG.get_settings().youtube_channel_whitelist) {
                $("#div_whitelist_channel").html(translate("whitelist_youtube_channel", parseURI.parseSearch(tab.unicodeUrl).ab_channel));
                show(["div_whitelist_channel"]);
            }

            // In Safari with content blocking enabled,
            // whitelisting of domains is not currently supported.
            if (SAFARI &&
                BG.get_settings().safari_content_blocking) {
                hide(["div_paused_adblock", "div_whitelist_page", "div_whitelist"]);
            }

            if (SAFARI ||
                !info.display_menu_stats ||
                paused ||
                info.disabled_site ||
                info.whitelisted) {
                hide(["block_counts"]);
            }

            // If there's an update on Edge,
            // show a notification about the udpate
            if (EDGE) {
                hide(["div_help_hide_start"]);
                if (storage_get("update_available")) {
                    show(["update"]);
                }
            }

            // Currently there's no way,
            // how to hide the extension button
            if (FIREFOX) {
                hide(["div_help_hide_start"]);
            }

            for (var div in shown) {
                if (shown[div]) {
                    $("#" + div).show();
                }
            }

        });

        if (SAFARI) {
            // Update the width and height of popover in Safari
            $(window).on("load", function() {
                var popupheight = $("body").outerHeight();
                safari.extension.popovers[0].height = popupheight + 5;
                safari.extension.popovers[0].width = 270;
            });
        }

        // We need to reload popover in Safari, so that we could
        // update popover according to the status of AdBlock.
        // We don't need to reload popup in Chrome,
        // because Chrome reloads every time the popup for us.
        function closeAndReloadPopup() {
            if (SAFARI) {
                safari.self.hide();
                setTimeout(function() {
                    window.location.reload();
                }, 200);
            } else {
                window.close();
            }
        }

        // Click handlers
        $("#titletext").click(function() {
            var url = "https://github.com/wolffbe/isaddon";
            BG.openTab(url);
            closeAndReloadPopup();
        });

        $("#div_paused_adblock").click(function() {
            chrome.runtime.sendMessage({
                status: "on",
                action: 'pause_adblock'
            });
            document.getElementById("picture").src = "../img/ISAdd-On.png";
            BG.adblock_is_paused(false);
            BG.handlerBehaviorChanged();
            if (!SAFARI) {
                BG.updateButtonUIAndContextMenus();
            }
            if (EDGE) {
                document.location.reload();
            }
            closeAndReloadPopup();
        });

        $("#div_pause_adblock").click(function() {
            chrome.runtime.sendMessage({
                status: "off",
                action: 'pause_adblock'
            });
            if (BG.get_settings().safari_content_blocking) {
                alert(translate("catblock_safaricontentblockingpausemessage"));
            } else {
                document.getElementById("picture").src = "../img/ISAdd-Off.png";
                BG.adblock_is_paused(true);
                if (!SAFARI) {
                    BG.updateButtonUIAndContextMenus();
                }
            }
            if (EDGE) {
                document.location.reload();
            }
            closeAndReloadPopup();
        });

        $("#div_options").click(function() {
            BG.openTab("options/index.html");
            closeAndReloadPopup();
        });

        $("#div_help_hide").click(function() {
            if (OPERA) {
                $("#help_hide_explanation").text(translate("operabutton_how_to_hide2")).slideToggle();
            } else if (SAFARI) {
                $("#help_hide_explanation").text(translate("catblock_safaributton_how_to_hide2")).
                slideToggle(function() {
                    var popupheight = $("body").outerHeight();
                    safari.extension.popovers[0].height = popupheight;
                });
            } else {
                $("#help_hide_explanation").slideToggle();
            }
        });
    });
});