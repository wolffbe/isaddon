var WKeit; //nur 1 von x Ads wird im Durchschnitt angezeigt, deklariert ab Zeile 687
var last;
var ads = [];

var picinjection = {

    // Given details about a picture and a target rectangle, return details
    // about how to place the picture in the target.
    //
    // pic object contains
    //   x - width
    //   y - height
    //   left - max crop allowed from left
    //   right - max crop allowed from right
    //   top - max crop allowed from top
    //   bot - max crop allowed from bottom
    //
    // target object contains
    //   x - width
    //   y - height
    //
    // result object contains
    //   x - width of background image to use (before crop)
    //   y - height of background image to use (before crop)
    //   top  - amount to offset top of photo in target to cause a vertical crop
    //   left - amount to offset left of photo in target to cause a horizontal crop
    //   width - width of visible area of result image
    //   height - height of visible area of result image
    //   offsettop  - amount to pad with blank space above picture
    //   offsetleft - amount to pad with blank space to left of picture
    //                These are used to center a picture in a tall or wide target
    _fit: function (pic, target) {

        var p=pic, t=target;
        // Step 0: if t.ratio > p.ratio, rotate |p| and |t| about their NW<->SE axes.

        // Our math in Step 1 and beyond relies on |t| being skinner than |p|.  We
        // rotate |t| and |p| about their NW<->SE axis if needed to make that true.
        var t_ratio = t.x / t.y;
        var p_ratio = p.width / p.height;
        if (t_ratio > p_ratio) {
            var rotate = this._rotate;
            rotate(pic); rotate(target);
            var result = this._fit(pic, target);
            rotate(pic); rotate(target);
            rotate(result);
            return result;
        }

        var width_ratio = p.width / t.x;
        var height_ratio = p.height / t.y;
        var ratio;
        var width;
        var height;
        if (width_ratio > height_ratio){
            width =  p.width / width_ratio;
            height = p.height / width_ratio;

        } else if (height_ratio > width_ratio) {
            width =  p.width / height_ratio;
            height = p.height / height_ratio;

        } else {
            width =  p.width / width_ratio;
            height = p.height / width_ratio;
        }

        // |t| is skinnier than |p|, so we need to crop the picture horizontally.

        // Now that we pull pix from the internet, cropping is disallowed.
        p.left = 0; p.right = 0; p.top = 0; p.bottom = 0;

        // Step 1: Calculate |crop_x|: total horizontal crop needed.
        var crop_max = Math.max(p.left + p.right, 0.001);
        // Crop as much as we must, but not past the max allowed crop.
        var crop_x = Math.min(p.width - p.height * t_ratio, crop_max);

        // Step 2: Calculate how much of that crop should be done on the left side
        // of the picture versus the right.

        // We will execute the crop by giving a background-image a CSS left offset,
        // so we only have to calculate the left crop and the right crop will happen
        // naturally due to the size of the target area not fitting the entire image.

        var crop_left = p.left * (crop_x / crop_max);

        // Step 3: Calculate how much we must scale up or down the original picture.

        var scale = t.x / (p.width - crop_x);

        // Scale the original picture and crop amounts in order to determine the width
        // and height of the visible display area, the x and y dimensions of the image
        // to display in it, and the crop amount to offset the image.  The end result
        // is an image positioned to show the correct pixels in the target area.

        var result = {};

        // Step 4: Add vertical padding if we weren't allowed to crop as much as we
        // liked, resulting in an image not tall enough to fill the target.

        var offsettop=Math.round((t.y - height) / 2);
        if (offsettop<0){offsettop=0;}
        var offsetleft=Math.round((t.x - width) / 2);
        if (offsetleft<0){offsetleft=0;}
        result.width = width.toString();
        result.height = height.toString();
        result.offsettop = offsettop.toString();
        result.offsetleft = offsetleft.toString();
        return result;
    },

    // Rotate a picture/target about its NW<->SE axis.
    _rotate: function(o) {

        var pairs = [["x", "y"], ["top", "left"], ["bot", "right"],
                     ["offsettop", "offsetleft"], ["width", "height"]];
        pairs.forEach(function(pair) {
            var a = pair[0], b = pair[1], tmp;
            if (o[a] || o[b]) {
                tmp = o[b]; o[b] = o[a]; o[a] = tmp; // swap
            }
        });
    },

    _dim: function(el, prop) {

        function intFor(val) {
            // Match two or more digits; treat < 10 as missing.  This lets us set
            // dims that look good for e.g. 1px tall ad holders (cnn.com footer.)
            var match = (val || "").match(/^([1-9][0-9]+)(px)?$/);
            if (!match) {
                return undefined;
            }

            return parseInt(match[1]);
        }

        // "getAttribute" property of an element might be undefined,
        // see github:CatBlock/catblock#65
        if (typeof el.getAttribute !== "function") {
            return intFor(window.getComputedStyle(el)[prop]);
        } else {
            return intFor(el.getAttribute(prop) || window.getComputedStyle(el)[prop]);
        }
    },

    _parentDim: function(el, prop) {

        // Special hack for Facebook, so Sponsored links are huge and beautiful
        // pictures instead of tiny or missing.
        if (/facebook/.test(document.location.href)) {
            return undefined;
        }
        var result = undefined;
        while (!result && el.parentNode) {
            result = this._dim(el.parentNode, prop);
            el = el.parentNode;
        }
        return result;
    },

    _targetSize: function(el) {

        var t = { x: this._dim(el, "width"), y: this._dim(el, "height") };

        // Make it rectangular if ratio is appropriate, or if we only know one dim
        // and it's so big that the 180k pixel max will force the pic to be skinny.
        if (t.x && !t.y && t.x > 400) {
            t.type = "wide";
        } else if (t.y && !t.x && t.y > 400) {
            t.type = "tall";
        } else if (Math.max(t.x,t.y) / Math.min(t.x,t.y) >= 2) { // false unless (t.x && t.y)
            t.type = (t.x > t.y ? "wide" : "tall");
        }

        if (!t.type) { // we didn't choose wide/tall
            t.type = ((t.x || t.y) > 125 ? "big" : "small");
        }

        return t;
    },

    // Call callbock with placement details for |el|, or with undefined if we don't
    // have enough info.
    _getPlacementFor: function(el, callback) {
        /*Problem: Wenn in der Klasse werden daten über seiten hinweg gespeichert,
         in der Methode aber zu kurz, da jedes Element einzeln in die Methode kommt*/
        var elementPosition= [];
        var that = this;
        var t = this._targetSize(el);

            // If we only have one dimension, we may choose to use the picture's ratio;
            // but don't go over 180k pixels (so e.g. 1000x__ doesn't insert a 1000x1000
            // picture (cnn.com)).  And if an ancestor has a size, don't exceed that.
            var max = 180000;
            if (t.x && !t.y) {
                var newY;
                if(t.x<300){newY=200;}
                else {newY=300;}
                var parentY = that._parentDim(el, "height");
                t.y = (parentY ? Math.min(newY, parentY) : newY);
            }
            if (t.y && !t.x) {
                var newX;
                if(t.y>450){newX=160;}
                else if(t.y>250){newX=120;}
                else {newX=100;}
                var parentX = that._parentDim(el, "width");
                t.x = (parentX ? Math.min(newX, parentX) : newX);
            }

        if(t.x && t.y && t.x >= 60 && t.y >= 60){
            if(t.x >=500 && t.y <140){
                t.y=2*t.y;
            }
        chrome.runtime.sendMessage({
                options: {width:t.x, height:t.y},
                method: 'GET',
                action: 'xhttp',
            }, function(pic) {
            if (!pic || pic=="noquery") {
                callback();
                return;
            }

            var result = that._fit(pic, t);
            result.src = pic.dataUrl;
            result.path = pic.path;
            result.href = pic.redirect;
            //result.width = pic.width;
            //result.height = pic.height;

            callback(result);
        });
    }
    },

    // Given a target element, augment it with a picture if possible.
    // Calls callback when finished.
    _augment: function(el, callback) {

        var that = this;

        this.enabled(function(enabled) {
            if (!enabled) {
                callback();
                return;
            }
            if(that._hasSibling(el)){
                callback();
                return;
            }
        
            var t = that._targetSize(el);
            if (t.x < 60 || t.y < 60){
                callback();
                return;
            }

            // Ads below the visible area are queued and get a banner once
            // they are scrolled to. (This check used to come after the one
            // below, which then skipped the queued ad on the second try.)
            if(!that._isScrolledIntoView(el)){
                if (ads.indexOf(el) === -1) {
                    ads.push(el);
                }
                callback();
                return;
            }

            if(!el.parentNode.isEqualNode(last)){
                last=el.parentNode;
            } else {
                callback();
                return;
            }

            that._getPlacementFor(el, function(placement) {
                if (!placement) {
                    callback();
                    return;
                }
                //img in a rein ?
                //var a= document.createElement("a");
                //a.setAttribute("href", placement.href);
                var newPic = document.createElement("img");
                newPic.classList.add("picinjection-image");
                newPic.src = placement.src;
                newPic.href = placement.href;
                newPic.dataset.isaddonPath = placement.path;
                var css = {
                    width: placement.width + "px",
                    height: placement.height + "px",
                    left: placement.offsetleft + "px",
                    top: placement.offsettop + "px",
                    //nächste beiden raus ? bzw alle danach ?
                    //background: "url(" + placement.src + ") no-repeat",
                    //backgroundPosition: "-" + placement.left + "px -" + placement.top + "px",
                    //backgroundSize: placement.x + "px " + placement.y + "px",
                    //margin: placement.offsettop + "px " + placement.offsetleft + "px",
                    // nytimes.com float:right ad at top is on the left without this
                    "float": (window.getComputedStyle(el).float || undefined)
                };
                for (var k in css) {
                    newPic.style[k] = css[k];
                }
                newPic.style.cursor = "pointer";
                newPic.style["margin-top"] = placement.offsettop + "px";
                newPic.style["margin-left"] = placement.offsetleft + "px";
                // hotmail ad is position:absolute; we must match its placement.
                // battefield.play4free.net imgs are absolute; ad is not img. match it.
                // reddit homepage sometimes gets a whole screenful of white if
                // inserted <img> is inline instead of block like what it augments.
                for (var k in {position:1,bottom:1,left:1,top:1,right:1,display:1}) {
                    newPic.style[k] = window.getComputedStyle(el)[k];
                }

                // Prevent clicking through to ad; go to attribution page instead
                newPic.addEventListener("click", function(e) {
                    //hier die weiterleitung ? oder eigenes a element ?
                    if (newPic.href) {
                        // The background page opens the redirect page in a new tab
                        // and logs the click. (window.open from here was closed
                        // again by the ad blocker's own popup blocking.)
                        chrome.runtime.sendMessage({ action: "click", url: newPic.dataset.isaddonPath, redirect: newPic.href });
                    }

                    /*
                    if (placement.attribution_url) {
                        window.open(placement.attribution_url);
                    }
                    */
                    e.preventDefault();
                    e.stopPropagation();
                    return false;
                }, false);

                window.addEventListener('scroll', function(e) {
                    if(that._isScrolledIntoView){
                        //Pseudocode
                        //that._augment(e) ? dann oben checken ob bereits visible
                    }
                });
                
                //das streichen da kein Overlay auf dem Bild sein soll
                //that._addInfoCardTo(newPic, placement);
                //a.appendChild(newPic);
                el.dataset.picinjectionaugmented = "true";
                if(that._hasSibling(el)){
                    return;
                    callback();
                } else {
                    el.parentNode.insertBefore(newPic, el);
                }

                callback();
            });
        });
    },

    //open the new Window
    //check if there is already an picture
    _hasSibling: function(el) {
	    var siblings = [];
	    el = el.parentNode.firstChild;
        do { if (el.className=="picinjection-image") siblings.push(el); } while (el = el.nextSibling);
        if(siblings.length>0){
            return true;
        } else {
            return false;
        }
	},

    //check if element is in view
    _isScrolledIntoView: function(elem)
    {
    var docViewTop = $(window).scrollTop();
    var docViewBottom = docViewTop + $(window).height();

    var elemTop = $(elem).offset().top-100;

    var visible = (elemTop <= docViewBottom);

    return visible;
    },

    // Add an info card to |newPic| that appears on hover.
    _addInfoCardTo: function(newPic, placement) {

        if (newPic.infoCard) {
            return;
        }
        // We use a direct sendMessage onmouseenter to avoid modifying
        // emit_page_broadcast.  Create card the first time we mouseover.
        // Then we can use jQuery's mouseenter and mouseleave to control when the
        // card comes and goes.
        newPic.addEventListener("mouseover", function() {
            if (newPic.infoCard) {
                return; // already created card
            }
            function after_jquery_is_available() {
                var cardsize = {
                    width: Math.max(placement.width, 180),
                    height: Math.max(placement.height, 100)
                };

                function position_card(card) {
                    var pos = $(newPic).offset();
                    pos.top += (placement.height - cardsize.height) / 2;
                    pos.left += (placement.width - cardsize.width) / 2;
                    if (pos.top < 0) {
                        pos.top = 0;
                    }
                    if (pos.left < 0) {
                        pos.left = 0;
                    }
                    card.css(pos);
                }

                newPic.infoCard = $("<div>", {
                    "class": "picinjection-infocard",
                    css: {
                        "position": "absolute",
                        "min-width": cardsize.width,
                        "min-height": cardsize.height,
                        "z-index": 1000000,
                        "padding": 3,
                        "box-sizing": "border-box",
                        "border": "2px solid rgb(128, 128, 128)",
                        "font": "normal small Arial, sans-serif",
                        "color": "black",
                        "background-color": "rgba(188, 188, 188, 0.7)"
                    } });
                newPic.infoCard.appendTo("body");
                var folder = "img/";
                newPic.infoCard.
                append($("<a>", {
                    text: "X",
                    title: "Remove (just this once)",
                    css: {
                        float: "right",
                        "font": "bold 20px sans-serif",
                        "text-decoration": "none",
                        color: "blue",
                        "margin-left": 10,
                        cursor: "pointer"
                    },
                    click: function() {
                        newPic.infoCard.remove();
                        $(newPic).remove();
                    }
                })).
                append($("<img>", {
                    css: {
                        float: "right",
                        // independent.co.uk borders all imgs
                        border: "none"
                    },
                    src: chrome.runtime.getURL(folder + "icon19.png")
                })).
                append("<br>");

                var wrapper = $("<div>", {
                    css: {
                        "max-width": 180,
                        "margin": "0 auto",
                        "text-align": "center"
                    }
                });
                wrapper.
                append($("<i>", { text: placement.photo_title })).
                append("<br/><br/>").
                append($("<a>", {
                    href: placement.attribution_url,
                    target: "_blank",
                    text: "See Original"
                }));
                wrapper.appendTo(newPic.infoCard);
                wrapper.css("margin-top", (newPic.infoCard.height() - wrapper.height()) / 2);

                // Now that all the elements are on the card so it knows its height...
                position_card(newPic.infoCard);

                $(newPic).mouseover(function() {
                    $(".picinjection-infocard:visible").hide();
                    // newPic may have moved relative to the document, so recalculate
                    // position before showing.
                    position_card(newPic.infoCard);
                    newPic.infoCard.show();
                });
                // Known bug: mouseleave is not called if you mouse over only 1 pixel
                // of newPic, then leave.  So infoCard is not removed.
                newPic.infoCard.mouseleave(function() {
                    $(".picinjection-infocard:visible").hide();
                });
            }
            if (typeof jQuery !== "undefined") {
                after_jquery_is_available();
            }
            else {
                chrome.runtime.sendMessage(
                    { command:"inject_jquery", allFrames: (window !== window.top) },
                    after_jquery_is_available
                );
            }
        }, false);
    },

    // Returns true if |el| or an ancestor was hidden by an AdBlock hiding rule.
    _inHiddenSection: function(el) {
        return window.getComputedStyle(el).orphans === "4321";
    },

    // Find the ancestor of el that was hidden by AdBlock, and augment it
    // with a picture.  Assumes _inHiddenSection(el) is true.
    _augmentHiddenSectionContaining: function(el) {

        // Find the top hidden node (the one AdBlock originally hid)
        while (this._inHiddenSection(el.parentNode)) {
            el = el.parentNode;
        }

        this._forceToOriginalSizeAndAugment(el, "block");
    },

    augmentBlockedElIfRightType: function(el) {
        if (el.nodeName in { IMG: 1, IFRAME: 1, "OBJECT": 1, EMBED: 1 }) {
            picinjection._forceToOriginalSizeAndAugment(el, "");
        }
    },

    _forceToOriginalSizeAndAugment: function(el, displayValue) {

        // We may have already augmented this element...
        if (el.dataset.picinjectionaugmented) {
            return;
        }

        var oldCssText = el.style.cssText;
        el.style.setProperty("visibility", "hidden", "important");
        el.style.setProperty("display", displayValue, "important");
        var size = el.style.backgroundPosition.match(/^(\w+) (\w+)$/);
        if (size) {
            // Restore el.width&el.height to whatever they were before AdBlock.
            var dims = { width: size[1], height: size[2] };
            for (var dim in dims) {
                if (dims[dim] === "-1px") {
                    el.removeAttribute(dim);
                } else {
                    el.setAttribute(dim, dims[dim]);
                }
            }
        }

        this._augment(el, function() {
            el.style.cssText = oldCssText; // Re-hide the section
            var addedImgs = document.getElementsByClassName("picinjection-image");
            for (var i = 0; i < addedImgs.length; i++) {
                var displayVal = window.getComputedStyle(addedImgs[i]).display;
                if (displayVal === "none") {
                    addedImgs[i].style.display = "";
                }
            }

        });

    },

    translate: function(key) {

        var text = {
            "explanation": {
                en: "AdBlock now shows you cats instead of ads!",
                es: "AdBlock ahora muestra los gatos en lugar de anuncios!",
                fr: "Dorénavant AdBlock affichera des chats à la place des publicités!",
                de: "AdBlock ersetzt ab heute Werbung durch Katzen!",
                ru: "AdBlock теперь отображает котов вместо рекламы!",
                nl: "AdBlock toont je nu katten in plaats van advertenties!",
                zh: "现在显示的AdBlock猫，而不是广告！"
            },
            "stop_showing": {
                en: "Stop showing me cats!",
                es: "No mostrar los gatos!",
                fr: "Arrêter l'affichage des chats!",
                de: "Keine Katzen mehr anzeigen!",
                ru: "Не показывать кошек!",
                nl: "Toon geen katten meer!",
                zh: "不显示猫图片！"
            },
            "ok_no_more": {
                en: "OK, AdBlock will not show you any more cats.\n\nHappy April Fools' Day!",
                es: "OK, AdBlock no te mostrará los gatos.\n\nFeliz Día de los Inocentes!",
                fr: "OK, AdBlock n'affichera plus de chats.\n\nJ'espère que mon poisson d'avril vous a plu!",
                de: "AdBlock wird keine Katzen mehr anzeigen.\n\nApril, April!",
                ru: "Хорошо, AdBlock не будет отображаться кошек.\n\nЕсть счастливый День дурака",
                nl: "1 April!!\n\nAdBlock zal vanaf nu geen katten meer tonen.",
                zh: "OK，的AdBlock不会显示猫。\n\n幸福四月愚人节！"
            },
            "new": {
                en: "New!",
                es: "Nuevo!",
                fr: "Nouveau!",
                de: "Neu!",
                ru: "новое!",
                nl: "Nieuw!",
                zh: "新！"
            },
            "enable_picinjection": {
                en: "Display a pretty picture in place of ads.",
                es: "Mostrar una foto bonita en lugar de anuncios.",
                fr: "Afficher des belles images à la place des publicités.",
                de: "Werbung durch schöne Bilder ersetzen.",
                ru: "Показать красивую картинку вместо объявления.",
                nl: "Toon een leuke afbeelding op de plaats waar advertenties stonden.",
                zh: "显示漂亮的照片，而不是广告。"
            },
            "learn_more": {
                en: "Learn more",
                es: "Más información",
                fr: "En savoir plus",
                de: "Mehr Informationen",
                ru: "Подробнее",
                nl: "Meer informatie",
                zh: "了解更多信息"
            },
            "the_url": {
                // don't translate into other locales
                en: "https://chromeadblock.com/catblock/"
            }
        };
        var locale = determineUserLanguage();
        var msg = text[key] || {};
        return msg[locale] || msg.en;
    },

    _picdata: {

        "big": [
            { filename: "5.jpg",
             x: 270, y: 256, left: 20, right: 5, top: 27, bot: 0 },
            { filename: "6.jpg",
             x: 350, y: 263, left: 153, right: 54, top: 45, bot: 87 },
            { filename: "big1.jpg",
             x: 228, y: 249, left: 96, right: 52, top: 68, bot: 67 },
            { filename: "big2.jpg",
             x: 236, y: 399, left: 41, right: 0, top: 0, bot: 50 },
            { filename: "big3.jpg",
             x: 340, y: 375, left: 0, right: 52, top: 42, bot: 10 },
            { filename: "big4.jpg",
             x: 170, y: 240, left: 28, right: 87, top: 20, bot: 4 },
            { filename: "1.jpg",
             x: 384, y: 288, left: 52, right: 121, top: 73, bot: 36 }
        ],
        "small": [
            { filename: "7.jpg",
             x: 132, y: 91, left: 33, right: 26, top: 0, bot: 0 },
            { filename: "9.jpg",
             x: 121, y: 102, left: 0, right: 0, top: 0, bot: 0 },
            { filename: "small1.jpg",
             x: 115, y: 125, left: 0, right: 0, top: 0, bot: 0 },
            { filename: "small2.jpg",
             x: 126, y: 131, left: 0, right: 0, top: 0, bot: 0 },
            { filename: "small3.jpg",
             x: 105, y: 98, left: 0, right: 0, top: 0, bot: 0 },
            { filename: "small4.jpg",
             x: 135, y: 126, left: 0, right: 0, top: 0, bot: 0 },
            { filename: "small5.jpg",
             x: 133, y: 108, left: 0, right: 0, top: 0, bot: 0 },
            { filename: "small6.jpg",
             x: 120, y: 99, left: 0, right: 0, top: 0, bot: 0 },
            { filename: "small7.jpg",
             x: 124, y: 96, left: 0, right: 0, top: 0, bot: 0 },
            { filename: "small8.jpg",
             x: 119, y: 114, left: 0, right: 0, top: 0, bot: 0 }
        ],
        "wide": [
            { filename: "wide1.jpg",
             x: 382, y: 137, left: 0, right: 0, top: 9, bot: 5 },
            { filename: "wide2.jpg",
             x: 470, y: 102, left:0, right: 0, top: 0, bot: 0 },
            { filename: "wide3.jpg",
             x: 251, y: 90, left:0, right: 0, top: 0, bot: 0 },
            { filename: "wide4.jpg",
             x: 469, y: 162, left:0, right: 0, top: 22, bot: 12 },
            { filename: "big3.jpg",  // big
             x: 340, y: 375, left: 0, right: 0, top: 66, bot: 226 },
            { filename: "1.jpg",  // big
             x: 384, y: 288, left: 0, right: 0, top: 116, bot: 117 },
            { filename: "6.jpg",  // big
             x: 350, y: 263, left: 0, right: 0, top: 73, bot: 100 }
        ],
        "tall": [
            { filename: "8.jpg",
             x: 240, y: 480, left: 69, right: 51, top: 0, bot: 0 },
            { filename: "tall3.jpg",
             x: 103, y: 272, left: 0, right: 0, top: 0, bot: 0 },
            { filename: "tall4.jpg",
             x: 139, y: 401, left: 0, right: 0, top: 0, bot: 0 },
            { filename: "tall5.jpg",
             x: 129, y: 320, left: 5, right: 28, top: 0, bot: 0 },
            { filename: "tall6.jpg",
             x: 109, y: 385, left: 9, right: 7, top: 0, bot: 0 },
            { filename: "5.jpg",  // big
             x: 270, y: 256, left: 180, right: 45, top: 0, bot: 0 },
            { filename: "big1.jpg",  // big
             x: 228, y: 249, left: 96, right: 52, top: 0, bot: 0 },
            { filename: "big3.jpg",  // big
             x: 340, y: 375, left: 159, right: 60, top: 0, bot: 0 }
        ]
    },

    enabled: function(callback) {
        BGcall("get_settings", function(settings) {
            callback(settings.catblock);
        });
    }
}; // end picinjection

// Augmentation code, which replaces blocked and hidden ads
// with cats or anything else
if (!SAFARI) {
    // Augment blocked ads on Blink-based browsers => images/subdocuments/objects
    chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
        if (request.command !== "purge-elements" ||
            request.frameUrl !== document.location.href) {
            return;
        }

        var ads = document.querySelectorAll(request.selector);

        for (var i = 0; i < ads.length; i++) {
                picinjection.augmentBlockedElIfRightType(ads[i]);
            } 

        sendResponse(true);
    });

    // Augment hidden ads on Blink-based browsers
    function augmentHiddenElements(selector) {
        var ads = document.querySelectorAll(selector);

        for (var i = 0; i < ads.length; i++) {
            picinjection._augmentHiddenSectionContaining(ads[i]);
        }
    }
} else {
    // Augment blocked and hidden ads on Safari
    document.addEventListener("beforeload", function(event) {
        if (picinjection._inHiddenSection(event.target)) {
            picinjection._augmentHiddenSectionContaining(event.target);
        }
    }, true);
}

window.addEventListener("scroll", function(e){
    // Go backwards, since augmenting removes entries from |ads|. The ad is
    // shown for a moment again so that its position can be measured.
    for(var i=ads.length-1; i>=0; i--){
        var el = ads[i];
        ads.splice(i,1);
        picinjection._forceToOriginalSizeAndAugment(el, "block");
    }
});
