(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf, __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from == "object" || typeof from == "function")
      for (let key of __getOwnPropNames(from))
        !__hasOwnProp.call(to, key) && key !== except && __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: !0 }) : target,
    mod
  ));

  // node_modules/@mozilla/readability/Readability.js
  var require_Readability = __commonJS({
    "node_modules/@mozilla/readability/Readability.js"(exports, module) {
      function Readability2(doc, options) {
        if (options && options.documentElement)
          doc = options, options = arguments[2];
        else if (!doc || !doc.documentElement)
          throw new Error(
            "First argument to Readability constructor should be a document object."
          );
        if (options = options || {}, this._doc = doc, this._docJSDOMParser = this._doc.firstChild.__JSDOMParser__, this._articleTitle = null, this._articleByline = null, this._articleDir = null, this._articleSiteName = null, this._attempts = [], this._metadata = {}, this._debug = !!options.debug, this._maxElemsToParse = options.maxElemsToParse || this.DEFAULT_MAX_ELEMS_TO_PARSE, this._nbTopCandidates = options.nbTopCandidates || this.DEFAULT_N_TOP_CANDIDATES, this._charThreshold = options.charThreshold || this.DEFAULT_CHAR_THRESHOLD, this._classesToPreserve = this.CLASSES_TO_PRESERVE.concat(
          options.classesToPreserve || []
        ), this._keepClasses = !!options.keepClasses, this._serializer = options.serializer || function(el) {
          return el.innerHTML;
        }, this._disableJSONLD = !!options.disableJSONLD, this._allowedVideoRegex = options.allowedVideoRegex || this.REGEXPS.videos, this._linkDensityModifier = options.linkDensityModifier || 0, this._flags = this.FLAG_STRIP_UNLIKELYS | this.FLAG_WEIGHT_CLASSES | this.FLAG_CLEAN_CONDITIONALLY, this._debug) {
          let logNode = function(node) {
            if (node.nodeType == node.TEXT_NODE)
              return `${node.nodeName} ("${node.textContent}")`;
            let attrPairs = Array.from(node.attributes || [], function(attr) {
              return `${attr.name}="${attr.value}"`;
            }).join(" ");
            return `<${node.localName} ${attrPairs}>`;
          };
          this.log = function() {
            if (typeof console < "u") {
              let args = Array.from(arguments, (arg) => arg && arg.nodeType == this.ELEMENT_NODE ? logNode(arg) : arg);
              args.unshift("Reader: (Readability)"), console.log(...args);
            } else if (typeof dump < "u") {
              var msg = Array.prototype.map.call(arguments, function(x) {
                return x && x.nodeName ? logNode(x) : x;
              }).join(" ");
              dump("Reader: (Readability) " + msg + `
`);
            }
          };
        } else
          this.log = function() {
          };
      }
      Readability2.prototype = {
        FLAG_STRIP_UNLIKELYS: 1,
        FLAG_WEIGHT_CLASSES: 2,
        FLAG_CLEAN_CONDITIONALLY: 4,
        // https://developer.mozilla.org/en-US/docs/Web/API/Node/nodeType
        ELEMENT_NODE: 1,
        TEXT_NODE: 3,
        // Max number of nodes supported by this parser. Default: 0 (no limit)
        DEFAULT_MAX_ELEMS_TO_PARSE: 0,
        // The number of top candidates to consider when analysing how
        // tight the competition is among candidates.
        DEFAULT_N_TOP_CANDIDATES: 5,
        // Element tags to score by default.
        DEFAULT_TAGS_TO_SCORE: "section,h2,h3,h4,h5,h6,p,td,pre".toUpperCase().split(","),
        // The default number of chars an article must have in order to return a result
        DEFAULT_CHAR_THRESHOLD: 500,
        // All of the regular expressions in use within readability.
        // Defined up here so we don't instantiate them repeatedly in loops.
        REGEXPS: {
          // NOTE: These two regular expressions are duplicated in
          // Readability-readerable.js. Please keep both copies in sync.
          unlikelyCandidates: /-ad-|ai2html|banner|breadcrumbs|combx|comment|community|cover-wrap|disqus|extra|footer|gdpr|header|legends|menu|related|remark|replies|rss|shoutbox|sidebar|skyscraper|social|sponsor|supplemental|ad-break|agegate|pagination|pager|popup|yom-remote/i,
          okMaybeItsACandidate: /and|article|body|column|content|main|shadow/i,
          positive: /article|body|content|entry|hentry|h-entry|main|page|pagination|post|text|blog|story/i,
          negative: /-ad-|hidden|^hid$| hid$| hid |^hid |banner|combx|comment|com-|contact|footer|gdpr|masthead|media|meta|outbrain|promo|related|scroll|share|shoutbox|sidebar|skyscraper|sponsor|shopping|tags|widget/i,
          extraneous: /print|archive|comment|discuss|e[\-]?mail|share|reply|all|login|sign|single|utility/i,
          byline: /byline|author|dateline|writtenby|p-author/i,
          replaceFonts: /<(\/?)font[^>]*>/gi,
          normalize: /\s{2,}/g,
          videos: /\/\/(www\.)?((dailymotion|youtube|youtube-nocookie|player\.vimeo|v\.qq)\.com|(archive|upload\.wikimedia)\.org|player\.twitch\.tv)/i,
          shareElements: /(\b|_)(share|sharedaddy)(\b|_)/i,
          nextLink: /(next|weiter|continue|>([^\|]|$)|»([^\|]|$))/i,
          prevLink: /(prev|earl|old|new|<|«)/i,
          tokenize: /\W+/g,
          whitespace: /^\s*$/,
          hasContent: /\S$/,
          hashUrl: /^#.+/,
          srcsetUrl: /(\S+)(\s+[\d.]+[xw])?(\s*(?:,|$))/g,
          b64DataUrl: /^data:\s*([^\s;,]+)\s*;\s*base64\s*,/i,
          // Commas as used in Latin, Sindhi, Chinese and various other scripts.
          // see: https://en.wikipedia.org/wiki/Comma#Comma_variants
          commas: /\u002C|\u060C|\uFE50|\uFE10|\uFE11|\u2E41|\u2E34|\u2E32|\uFF0C/g,
          // See: https://schema.org/Article
          jsonLdArticleTypes: /^Article|AdvertiserContentArticle|NewsArticle|AnalysisNewsArticle|AskPublicNewsArticle|BackgroundNewsArticle|OpinionNewsArticle|ReportageNewsArticle|ReviewNewsArticle|Report|SatiricalArticle|ScholarlyArticle|MedicalScholarlyArticle|SocialMediaPosting|BlogPosting|LiveBlogPosting|DiscussionForumPosting|TechArticle|APIReference$/,
          // used to see if a node's content matches words commonly used for ad blocks or loading indicators
          adWords: /^(ad(vertising|vertisement)?|pub(licité)?|werb(ung)?|广告|Реклама|Anuncio)$/iu,
          loadingWords: /^((loading|正在加载|Загрузка|chargement|cargando)(…|\.\.\.)?)$/iu
        },
        UNLIKELY_ROLES: [
          "menu",
          "menubar",
          "complementary",
          "navigation",
          "alert",
          "alertdialog",
          "dialog"
        ],
        DIV_TO_P_ELEMS: /* @__PURE__ */ new Set([
          "BLOCKQUOTE",
          "DL",
          "DIV",
          "IMG",
          "OL",
          "P",
          "PRE",
          "TABLE",
          "UL"
        ]),
        ALTER_TO_DIV_EXCEPTIONS: ["DIV", "ARTICLE", "SECTION", "P", "OL", "UL"],
        PRESENTATIONAL_ATTRIBUTES: [
          "align",
          "background",
          "bgcolor",
          "border",
          "cellpadding",
          "cellspacing",
          "frame",
          "hspace",
          "rules",
          "style",
          "valign",
          "vspace"
        ],
        DEPRECATED_SIZE_ATTRIBUTE_ELEMS: ["TABLE", "TH", "TD", "HR", "PRE"],
        // The commented out elements qualify as phrasing content but tend to be
        // removed by readability when put into paragraphs, so we ignore them here.
        PHRASING_ELEMS: [
          // "CANVAS", "IFRAME", "SVG", "VIDEO",
          "ABBR",
          "AUDIO",
          "B",
          "BDO",
          "BR",
          "BUTTON",
          "CITE",
          "CODE",
          "DATA",
          "DATALIST",
          "DFN",
          "EM",
          "EMBED",
          "I",
          "IMG",
          "INPUT",
          "KBD",
          "LABEL",
          "MARK",
          "MATH",
          "METER",
          "NOSCRIPT",
          "OBJECT",
          "OUTPUT",
          "PROGRESS",
          "Q",
          "RUBY",
          "SAMP",
          "SCRIPT",
          "SELECT",
          "SMALL",
          "SPAN",
          "STRONG",
          "SUB",
          "SUP",
          "TEXTAREA",
          "TIME",
          "VAR",
          "WBR"
        ],
        // These are the classes that readability sets itself.
        CLASSES_TO_PRESERVE: ["page"],
        // These are the list of HTML entities that need to be escaped.
        HTML_ESCAPE_MAP: {
          lt: "<",
          gt: ">",
          amp: "&",
          quot: '"',
          apos: "'"
        },
        /**
         * Run any post-process modifications to article content as necessary.
         *
         * @param Element
         * @return void
         **/
        _postProcessContent(articleContent) {
          this._fixRelativeUris(articleContent), this._simplifyNestedElements(articleContent), this._keepClasses || this._cleanClasses(articleContent);
        },
        /**
         * Iterates over a NodeList, calls `filterFn` for each node and removes node
         * if function returned `true`.
         *
         * If function is not passed, removes all the nodes in node list.
         *
         * @param NodeList nodeList The nodes to operate on
         * @param Function filterFn the function to use as a filter
         * @return void
         */
        _removeNodes(nodeList, filterFn) {
          if (this._docJSDOMParser && nodeList._isLiveNodeList)
            throw new Error("Do not pass live node lists to _removeNodes");
          for (var i = nodeList.length - 1; i >= 0; i--) {
            var node = nodeList[i], parentNode = node.parentNode;
            parentNode && (!filterFn || filterFn.call(this, node, i, nodeList)) && parentNode.removeChild(node);
          }
        },
        /**
         * Iterates over a NodeList, and calls _setNodeTag for each node.
         *
         * @param NodeList nodeList The nodes to operate on
         * @param String newTagName the new tag name to use
         * @return void
         */
        _replaceNodeTags(nodeList, newTagName) {
          if (this._docJSDOMParser && nodeList._isLiveNodeList)
            throw new Error("Do not pass live node lists to _replaceNodeTags");
          for (let node of nodeList)
            this._setNodeTag(node, newTagName);
        },
        /**
         * Iterate over a NodeList, which doesn't natively fully implement the Array
         * interface.
         *
         * For convenience, the current object context is applied to the provided
         * iterate function.
         *
         * @param  NodeList nodeList The NodeList.
         * @param  Function fn       The iterate function.
         * @return void
         */
        _forEachNode(nodeList, fn) {
          Array.prototype.forEach.call(nodeList, fn, this);
        },
        /**
         * Iterate over a NodeList, and return the first node that passes
         * the supplied test function
         *
         * For convenience, the current object context is applied to the provided
         * test function.
         *
         * @param  NodeList nodeList The NodeList.
         * @param  Function fn       The test function.
         * @return void
         */
        _findNode(nodeList, fn) {
          return Array.prototype.find.call(nodeList, fn, this);
        },
        /**
         * Iterate over a NodeList, return true if any of the provided iterate
         * function calls returns true, false otherwise.
         *
         * For convenience, the current object context is applied to the
         * provided iterate function.
         *
         * @param  NodeList nodeList The NodeList.
         * @param  Function fn       The iterate function.
         * @return Boolean
         */
        _someNode(nodeList, fn) {
          return Array.prototype.some.call(nodeList, fn, this);
        },
        /**
         * Iterate over a NodeList, return true if all of the provided iterate
         * function calls return true, false otherwise.
         *
         * For convenience, the current object context is applied to the
         * provided iterate function.
         *
         * @param  NodeList nodeList The NodeList.
         * @param  Function fn       The iterate function.
         * @return Boolean
         */
        _everyNode(nodeList, fn) {
          return Array.prototype.every.call(nodeList, fn, this);
        },
        _getAllNodesWithTag(node, tagNames) {
          return node.querySelectorAll ? node.querySelectorAll(tagNames.join(",")) : [].concat.apply(
            [],
            tagNames.map(function(tag) {
              var collection = node.getElementsByTagName(tag);
              return Array.isArray(collection) ? collection : Array.from(collection);
            })
          );
        },
        /**
         * Removes the class="" attribute from every element in the given
         * subtree, except those that match CLASSES_TO_PRESERVE and
         * the classesToPreserve array from the options object.
         *
         * @param Element
         * @return void
         */
        _cleanClasses(node) {
          var classesToPreserve = this._classesToPreserve, className = (node.getAttribute("class") || "").split(/\s+/).filter((cls) => classesToPreserve.includes(cls)).join(" ");
          for (className ? node.setAttribute("class", className) : node.removeAttribute("class"), node = node.firstElementChild; node; node = node.nextElementSibling)
            this._cleanClasses(node);
        },
        /**
         * Tests whether a string is a URL or not.
         *
         * @param {string} str The string to test
         * @return {boolean} true if str is a URL, false if not
         */
        _isUrl(str) {
          try {
            return new URL(str), !0;
          } catch (e) {
            return !1;
          }
        },
        /**
         * Converts each <a> and <img> uri in the given element to an absolute URI,
         * ignoring #ref URIs.
         *
         * @param Element
         * @return void
         */
        _fixRelativeUris(articleContent) {
          var baseURI = this._doc.baseURI, documentURI = this._doc.documentURI;
          function toAbsoluteURI(uri) {
            if (baseURI == documentURI && uri.charAt(0) == "#")
              return uri;
            try {
              return new URL(uri, baseURI).href;
            } catch (ex) {
            }
            return uri;
          }
          var links = this._getAllNodesWithTag(articleContent, ["a"]);
          this._forEachNode(links, function(link) {
            var href = link.getAttribute("href");
            if (href)
              if (href.indexOf("javascript:") === 0)
                if (link.childNodes.length === 1 && link.childNodes[0].nodeType === this.TEXT_NODE) {
                  var text = this._doc.createTextNode(link.textContent);
                  link.parentNode.replaceChild(text, link);
                } else {
                  for (var container = this._doc.createElement("span"); link.firstChild; )
                    container.appendChild(link.firstChild);
                  link.parentNode.replaceChild(container, link);
                }
              else
                link.setAttribute("href", toAbsoluteURI(href));
          });
          var medias = this._getAllNodesWithTag(articleContent, [
            "img",
            "picture",
            "figure",
            "video",
            "audio",
            "source"
          ]);
          this._forEachNode(medias, function(media) {
            var src = media.getAttribute("src"), poster = media.getAttribute("poster"), srcset = media.getAttribute("srcset");
            if (src && media.setAttribute("src", toAbsoluteURI(src)), poster && media.setAttribute("poster", toAbsoluteURI(poster)), srcset) {
              var newSrcset = srcset.replace(
                this.REGEXPS.srcsetUrl,
                function(_, p1, p2, p3) {
                  return toAbsoluteURI(p1) + (p2 || "") + p3;
                }
              );
              media.setAttribute("srcset", newSrcset);
            }
          });
        },
        _simplifyNestedElements(articleContent) {
          for (var node = articleContent; node; ) {
            if (node.parentNode && ["DIV", "SECTION"].includes(node.tagName) && !(node.id && node.id.startsWith("readability"))) {
              if (this._isElementWithoutContent(node)) {
                node = this._removeAndGetNext(node);
                continue;
              } else if (this._hasSingleTagInsideElement(node, "DIV") || this._hasSingleTagInsideElement(node, "SECTION")) {
                for (var child = node.children[0], i = 0; i < node.attributes.length; i++)
                  child.setAttributeNode(node.attributes[i].cloneNode());
                node.parentNode.replaceChild(child, node), node = child;
                continue;
              }
            }
            node = this._getNextNode(node);
          }
        },
        /**
         * Get the article title as an H1.
         *
         * @return string
         **/
        _getArticleTitle() {
          var doc = this._doc, curTitle = "", origTitle = "";
          try {
            curTitle = origTitle = doc.title.trim(), typeof curTitle != "string" && (curTitle = origTitle = this._getInnerText(
              doc.getElementsByTagName("title")[0]
            ));
          } catch (e) {
          }
          var titleHadHierarchicalSeparators = !1;
          function wordCount(str) {
            return str.split(/\s+/).length;
          }
          if (/ [\|\-\\\/>»] /.test(curTitle)) {
            titleHadHierarchicalSeparators = / [\\\/>»] /.test(curTitle);
            let allSeparators = Array.from(origTitle.matchAll(/ [\|\-\\\/>»] /gi));
            curTitle = origTitle.substring(0, allSeparators.pop().index), wordCount(curTitle) < 3 && (curTitle = origTitle.replace(/^[^\|\-\\\/>»]*[\|\-\\\/>»]/gi, ""));
          } else if (curTitle.includes(": ")) {
            var headings = this._getAllNodesWithTag(doc, ["h1", "h2"]), trimmedTitle = curTitle.trim(), match = this._someNode(headings, function(heading) {
              return heading.textContent.trim() === trimmedTitle;
            });
            match || (curTitle = origTitle.substring(origTitle.lastIndexOf(":") + 1), wordCount(curTitle) < 3 ? curTitle = origTitle.substring(origTitle.indexOf(":") + 1) : wordCount(origTitle.substr(0, origTitle.indexOf(":"))) > 5 && (curTitle = origTitle));
          } else if (curTitle.length > 150 || curTitle.length < 15) {
            var hOnes = doc.getElementsByTagName("h1");
            hOnes.length === 1 && (curTitle = this._getInnerText(hOnes[0]));
          }
          curTitle = curTitle.trim().replace(this.REGEXPS.normalize, " ");
          var curTitleWordCount = wordCount(curTitle);
          return curTitleWordCount <= 4 && (!titleHadHierarchicalSeparators || curTitleWordCount != wordCount(origTitle.replace(/[\|\-\\\/>»]+/g, "")) - 1) && (curTitle = origTitle), curTitle;
        },
        /**
         * Prepare the HTML document for readability to scrape it.
         * This includes things like stripping javascript, CSS, and handling terrible markup.
         *
         * @return void
         **/
        _prepDocument() {
          var doc = this._doc;
          this._removeNodes(this._getAllNodesWithTag(doc, ["style"])), doc.body && this._replaceBrs(doc.body), this._replaceNodeTags(this._getAllNodesWithTag(doc, ["font"]), "SPAN");
        },
        /**
         * Finds the next node, starting from the given node, and ignoring
         * whitespace in between. If the given node is an element, the same node is
         * returned.
         */
        _nextNode(node) {
          for (var next = node; next && next.nodeType != this.ELEMENT_NODE && this.REGEXPS.whitespace.test(next.textContent); )
            next = next.nextSibling;
          return next;
        },
        /**
         * Replaces 2 or more successive <br> elements with a single <p>.
         * Whitespace between <br> elements are ignored. For example:
         *   <div>foo<br>bar<br> <br><br>abc</div>
         * will become:
         *   <div>foo<br>bar<p>abc</p></div>
         */
        _replaceBrs(elem) {
          this._forEachNode(this._getAllNodesWithTag(elem, ["br"]), function(br) {
            for (var next = br.nextSibling, replaced = !1; (next = this._nextNode(next)) && next.tagName == "BR"; ) {
              replaced = !0;
              var brSibling = next.nextSibling;
              next.remove(), next = brSibling;
            }
            if (replaced) {
              var p = this._doc.createElement("p");
              for (br.parentNode.replaceChild(p, br), next = p.nextSibling; next; ) {
                if (next.tagName == "BR") {
                  var nextElem = this._nextNode(next.nextSibling);
                  if (nextElem && nextElem.tagName == "BR")
                    break;
                }
                if (!this._isPhrasingContent(next))
                  break;
                var sibling = next.nextSibling;
                p.appendChild(next), next = sibling;
              }
              for (; p.lastChild && this._isWhitespace(p.lastChild); )
                p.lastChild.remove();
              p.parentNode.tagName === "P" && this._setNodeTag(p.parentNode, "DIV");
            }
          });
        },
        _setNodeTag(node, tag) {
          if (this.log("_setNodeTag", node, tag), this._docJSDOMParser)
            return node.localName = tag.toLowerCase(), node.tagName = tag.toUpperCase(), node;
          for (var replacement = node.ownerDocument.createElement(tag); node.firstChild; )
            replacement.appendChild(node.firstChild);
          node.parentNode.replaceChild(replacement, node), node.readability && (replacement.readability = node.readability);
          for (var i = 0; i < node.attributes.length; i++)
            replacement.setAttributeNode(node.attributes[i].cloneNode());
          return replacement;
        },
        /**
         * Prepare the article node for display. Clean out any inline styles,
         * iframes, forms, strip extraneous <p> tags, etc.
         *
         * @param Element
         * @return void
         **/
        _prepArticle(articleContent) {
          this._cleanStyles(articleContent), this._markDataTables(articleContent), this._fixLazyImages(articleContent), this._cleanConditionally(articleContent, "form"), this._cleanConditionally(articleContent, "fieldset"), this._clean(articleContent, "object"), this._clean(articleContent, "embed"), this._clean(articleContent, "footer"), this._clean(articleContent, "link"), this._clean(articleContent, "aside");
          var shareElementThreshold = this.DEFAULT_CHAR_THRESHOLD;
          this._forEachNode(articleContent.children, function(topCandidate) {
            this._cleanMatchedNodes(topCandidate, function(node, matchString) {
              return this.REGEXPS.shareElements.test(matchString) && node.textContent.length < shareElementThreshold;
            });
          }), this._clean(articleContent, "iframe"), this._clean(articleContent, "input"), this._clean(articleContent, "textarea"), this._clean(articleContent, "select"), this._clean(articleContent, "button"), this._cleanHeaders(articleContent), this._cleanConditionally(articleContent, "table"), this._cleanConditionally(articleContent, "ul"), this._cleanConditionally(articleContent, "div"), this._replaceNodeTags(
            this._getAllNodesWithTag(articleContent, ["h1"]),
            "h2"
          ), this._removeNodes(
            this._getAllNodesWithTag(articleContent, ["p"]),
            function(paragraph) {
              var contentElementCount = this._getAllNodesWithTag(paragraph, [
                "img",
                "embed",
                "object",
                "iframe"
              ]).length;
              return contentElementCount === 0 && !this._getInnerText(paragraph, !1);
            }
          ), this._forEachNode(
            this._getAllNodesWithTag(articleContent, ["br"]),
            function(br) {
              var next = this._nextNode(br.nextSibling);
              next && next.tagName == "P" && br.remove();
            }
          ), this._forEachNode(
            this._getAllNodesWithTag(articleContent, ["table"]),
            function(table) {
              var tbody = this._hasSingleTagInsideElement(table, "TBODY") ? table.firstElementChild : table;
              if (this._hasSingleTagInsideElement(tbody, "TR")) {
                var row = tbody.firstElementChild;
                if (this._hasSingleTagInsideElement(row, "TD")) {
                  var cell = row.firstElementChild;
                  cell = this._setNodeTag(
                    cell,
                    this._everyNode(cell.childNodes, this._isPhrasingContent) ? "P" : "DIV"
                  ), table.parentNode.replaceChild(cell, table);
                }
              }
            }
          );
        },
        /**
         * Initialize a node with the readability object. Also checks the
         * className/id for special names to add to its score.
         *
         * @param Element
         * @return void
         **/
        _initializeNode(node) {
          switch (node.readability = { contentScore: 0 }, node.tagName) {
            case "DIV":
              node.readability.contentScore += 5;
              break;
            case "PRE":
            case "TD":
            case "BLOCKQUOTE":
              node.readability.contentScore += 3;
              break;
            case "ADDRESS":
            case "OL":
            case "UL":
            case "DL":
            case "DD":
            case "DT":
            case "LI":
            case "FORM":
              node.readability.contentScore -= 3;
              break;
            case "H1":
            case "H2":
            case "H3":
            case "H4":
            case "H5":
            case "H6":
            case "TH":
              node.readability.contentScore -= 5;
              break;
          }
          node.readability.contentScore += this._getClassWeight(node);
        },
        _removeAndGetNext(node) {
          var nextNode = this._getNextNode(node, !0);
          return node.remove(), nextNode;
        },
        /**
         * Traverse the DOM from node to node, starting at the node passed in.
         * Pass true for the second parameter to indicate this node itself
         * (and its kids) are going away, and we want the next node over.
         *
         * Calling this in a loop will traverse the DOM depth-first.
         *
         * @param {Element} node
         * @param {boolean} ignoreSelfAndKids
         * @return {Element}
         */
        _getNextNode(node, ignoreSelfAndKids) {
          if (!ignoreSelfAndKids && node.firstElementChild)
            return node.firstElementChild;
          if (node.nextElementSibling)
            return node.nextElementSibling;
          do
            node = node.parentNode;
          while (node && !node.nextElementSibling);
          return node && node.nextElementSibling;
        },
        // compares second text to first one
        // 1 = same text, 0 = completely different text
        // works the way that it splits both texts into words and then finds words that are unique in second text
        // the result is given by the lower length of unique parts
        _textSimilarity(textA, textB) {
          var tokensA = textA.toLowerCase().split(this.REGEXPS.tokenize).filter(Boolean), tokensB = textB.toLowerCase().split(this.REGEXPS.tokenize).filter(Boolean);
          if (!tokensA.length || !tokensB.length)
            return 0;
          var uniqTokensB = tokensB.filter((token) => !tokensA.includes(token)), distanceB = uniqTokensB.join(" ").length / tokensB.join(" ").length;
          return 1 - distanceB;
        },
        /**
         * Checks whether an element node contains a valid byline
         *
         * @param node {Element}
         * @param matchString {string}
         * @return boolean
         */
        _isValidByline(node, matchString) {
          var rel = node.getAttribute("rel"), itemprop = node.getAttribute("itemprop"), bylineLength = node.textContent.trim().length;
          return (rel === "author" || itemprop && itemprop.includes("author") || this.REGEXPS.byline.test(matchString)) && !!bylineLength && bylineLength < 100;
        },
        _getNodeAncestors(node, maxDepth) {
          maxDepth = maxDepth || 0;
          for (var i = 0, ancestors = []; node.parentNode && (ancestors.push(node.parentNode), !(maxDepth && ++i === maxDepth)); )
            node = node.parentNode;
          return ancestors;
        },
        /***
         * grabArticle - Using a variety of metrics (content score, classname, element types), find the content that is
         *         most likely to be the stuff a user wants to read. Then return it wrapped up in a div.
         *
         * @param page a document to run upon. Needs to be a full document, complete with body.
         * @return Element
         **/
        /* eslint-disable-next-line complexity */
        _grabArticle(page) {
          this.log("**** grabArticle ****");
          var doc = this._doc, isPaging = page !== null;
          if (page = page || this._doc.body, !page)
            return this.log("No body found in document. Abort."), null;
          for (var pageCacheHtml = page.innerHTML; ; ) {
            this.log("Starting grabArticle loop");
            var stripUnlikelyCandidates = this._flagIsActive(
              this.FLAG_STRIP_UNLIKELYS
            ), elementsToScore = [], node = this._doc.documentElement;
            let shouldRemoveTitleHeader = !0;
            for (; node; ) {
              node.tagName === "HTML" && (this._articleLang = node.getAttribute("lang"));
              var matchString = node.className + " " + node.id;
              if (!this._isProbablyVisible(node)) {
                this.log("Removing hidden node - " + matchString), node = this._removeAndGetNext(node);
                continue;
              }
              if (node.getAttribute("aria-modal") == "true" && node.getAttribute("role") == "dialog") {
                node = this._removeAndGetNext(node);
                continue;
              }
              if (!this._articleByline && !this._metadata.byline && this._isValidByline(node, matchString)) {
                for (var endOfSearchMarkerNode = this._getNextNode(node, !0), next = this._getNextNode(node), itemPropNameNode = null; next && next != endOfSearchMarkerNode; ) {
                  var itemprop = next.getAttribute("itemprop");
                  if (itemprop && itemprop.includes("name")) {
                    itemPropNameNode = next;
                    break;
                  } else
                    next = this._getNextNode(next);
                }
                this._articleByline = (itemPropNameNode != null ? itemPropNameNode : node).textContent.trim(), node = this._removeAndGetNext(node);
                continue;
              }
              if (shouldRemoveTitleHeader && this._headerDuplicatesTitle(node)) {
                this.log(
                  "Removing header: ",
                  node.textContent.trim(),
                  this._articleTitle.trim()
                ), shouldRemoveTitleHeader = !1, node = this._removeAndGetNext(node);
                continue;
              }
              if (stripUnlikelyCandidates) {
                if (this.REGEXPS.unlikelyCandidates.test(matchString) && !this.REGEXPS.okMaybeItsACandidate.test(matchString) && !this._hasAncestorTag(node, "table") && !this._hasAncestorTag(node, "code") && node.tagName !== "BODY" && node.tagName !== "A") {
                  this.log("Removing unlikely candidate - " + matchString), node = this._removeAndGetNext(node);
                  continue;
                }
                if (this.UNLIKELY_ROLES.includes(node.getAttribute("role"))) {
                  this.log(
                    "Removing content with role " + node.getAttribute("role") + " - " + matchString
                  ), node = this._removeAndGetNext(node);
                  continue;
                }
              }
              if ((node.tagName === "DIV" || node.tagName === "SECTION" || node.tagName === "HEADER" || node.tagName === "H1" || node.tagName === "H2" || node.tagName === "H3" || node.tagName === "H4" || node.tagName === "H5" || node.tagName === "H6") && this._isElementWithoutContent(node)) {
                node = this._removeAndGetNext(node);
                continue;
              }
              if (this.DEFAULT_TAGS_TO_SCORE.includes(node.tagName) && elementsToScore.push(node), node.tagName === "DIV") {
                for (var p = null, childNode = node.firstChild; childNode; ) {
                  var nextSibling = childNode.nextSibling;
                  if (this._isPhrasingContent(childNode))
                    p !== null ? p.appendChild(childNode) : this._isWhitespace(childNode) || (p = doc.createElement("p"), node.replaceChild(p, childNode), p.appendChild(childNode));
                  else if (p !== null) {
                    for (; p.lastChild && this._isWhitespace(p.lastChild); )
                      p.lastChild.remove();
                    p = null;
                  }
                  childNode = nextSibling;
                }
                if (this._hasSingleTagInsideElement(node, "P") && this._getLinkDensity(node) < 0.25) {
                  var newNode = node.children[0];
                  node.parentNode.replaceChild(newNode, node), node = newNode, elementsToScore.push(node);
                } else this._hasChildBlockElement(node) || (node = this._setNodeTag(node, "P"), elementsToScore.push(node));
              }
              node = this._getNextNode(node);
            }
            var candidates = [];
            this._forEachNode(elementsToScore, function(elementToScore) {
              if (!(!elementToScore.parentNode || typeof elementToScore.parentNode.tagName > "u")) {
                var innerText = this._getInnerText(elementToScore);
                if (!(innerText.length < 25)) {
                  var ancestors2 = this._getNodeAncestors(elementToScore, 5);
                  if (ancestors2.length !== 0) {
                    var contentScore = 0;
                    contentScore += 1, contentScore += innerText.split(this.REGEXPS.commas).length, contentScore += Math.min(Math.floor(innerText.length / 100), 3), this._forEachNode(ancestors2, function(ancestor, level) {
                      if (!(!ancestor.tagName || !ancestor.parentNode || typeof ancestor.parentNode.tagName > "u")) {
                        if (typeof ancestor.readability > "u" && (this._initializeNode(ancestor), candidates.push(ancestor)), level === 0)
                          var scoreDivider = 1;
                        else level === 1 ? scoreDivider = 2 : scoreDivider = level * 3;
                        ancestor.readability.contentScore += contentScore / scoreDivider;
                      }
                    });
                  }
                }
              }
            });
            for (var topCandidates = [], c = 0, cl = candidates.length; c < cl; c += 1) {
              var candidate = candidates[c], candidateScore = candidate.readability.contentScore * (1 - this._getLinkDensity(candidate));
              candidate.readability.contentScore = candidateScore, this.log("Candidate:", candidate, "with score " + candidateScore);
              for (var t = 0; t < this._nbTopCandidates; t++) {
                var aTopCandidate = topCandidates[t];
                if (!aTopCandidate || candidateScore > aTopCandidate.readability.contentScore) {
                  topCandidates.splice(t, 0, candidate), topCandidates.length > this._nbTopCandidates && topCandidates.pop();
                  break;
                }
              }
            }
            var topCandidate = topCandidates[0] || null, neededToCreateTopCandidate = !1, parentOfTopCandidate;
            if (topCandidate === null || topCandidate.tagName === "BODY") {
              for (topCandidate = doc.createElement("DIV"), neededToCreateTopCandidate = !0; page.firstChild; )
                this.log("Moving child out:", page.firstChild), topCandidate.appendChild(page.firstChild);
              page.appendChild(topCandidate), this._initializeNode(topCandidate);
            } else if (topCandidate) {
              for (var alternativeCandidateAncestors = [], i = 1; i < topCandidates.length; i++)
                topCandidates[i].readability.contentScore / topCandidate.readability.contentScore >= 0.75 && alternativeCandidateAncestors.push(
                  this._getNodeAncestors(topCandidates[i])
                );
              var MINIMUM_TOPCANDIDATES = 3;
              if (alternativeCandidateAncestors.length >= MINIMUM_TOPCANDIDATES)
                for (parentOfTopCandidate = topCandidate.parentNode; parentOfTopCandidate.tagName !== "BODY"; ) {
                  for (var listsContainingThisAncestor = 0, ancestorIndex = 0; ancestorIndex < alternativeCandidateAncestors.length && listsContainingThisAncestor < MINIMUM_TOPCANDIDATES; ancestorIndex++)
                    listsContainingThisAncestor += Number(
                      alternativeCandidateAncestors[ancestorIndex].includes(
                        parentOfTopCandidate
                      )
                    );
                  if (listsContainingThisAncestor >= MINIMUM_TOPCANDIDATES) {
                    topCandidate = parentOfTopCandidate;
                    break;
                  }
                  parentOfTopCandidate = parentOfTopCandidate.parentNode;
                }
              topCandidate.readability || this._initializeNode(topCandidate), parentOfTopCandidate = topCandidate.parentNode;
              for (var lastScore = topCandidate.readability.contentScore, scoreThreshold = lastScore / 3; parentOfTopCandidate.tagName !== "BODY"; ) {
                if (!parentOfTopCandidate.readability) {
                  parentOfTopCandidate = parentOfTopCandidate.parentNode;
                  continue;
                }
                var parentScore = parentOfTopCandidate.readability.contentScore;
                if (parentScore < scoreThreshold)
                  break;
                if (parentScore > lastScore) {
                  topCandidate = parentOfTopCandidate;
                  break;
                }
                lastScore = parentOfTopCandidate.readability.contentScore, parentOfTopCandidate = parentOfTopCandidate.parentNode;
              }
              for (parentOfTopCandidate = topCandidate.parentNode; parentOfTopCandidate.tagName != "BODY" && parentOfTopCandidate.children.length == 1; )
                topCandidate = parentOfTopCandidate, parentOfTopCandidate = topCandidate.parentNode;
              topCandidate.readability || this._initializeNode(topCandidate);
            }
            var articleContent = doc.createElement("DIV");
            isPaging && (articleContent.id = "readability-content");
            var siblingScoreThreshold = Math.max(
              10,
              topCandidate.readability.contentScore * 0.2
            );
            parentOfTopCandidate = topCandidate.parentNode;
            for (var siblings = parentOfTopCandidate.children, s = 0, sl = siblings.length; s < sl; s++) {
              var sibling = siblings[s], append = !1;
              if (this.log(
                "Looking at sibling node:",
                sibling,
                sibling.readability ? "with score " + sibling.readability.contentScore : ""
              ), this.log(
                "Sibling has score",
                sibling.readability ? sibling.readability.contentScore : "Unknown"
              ), sibling === topCandidate)
                append = !0;
              else {
                var contentBonus = 0;
                if (sibling.className === topCandidate.className && topCandidate.className !== "" && (contentBonus += topCandidate.readability.contentScore * 0.2), sibling.readability && sibling.readability.contentScore + contentBonus >= siblingScoreThreshold)
                  append = !0;
                else if (sibling.nodeName === "P") {
                  var linkDensity = this._getLinkDensity(sibling), nodeContent = this._getInnerText(sibling), nodeLength = nodeContent.length;
                  (nodeLength > 80 && linkDensity < 0.25 || nodeLength < 80 && nodeLength > 0 && linkDensity === 0 && nodeContent.search(/\.( |$)/) !== -1) && (append = !0);
                }
              }
              append && (this.log("Appending node:", sibling), this.ALTER_TO_DIV_EXCEPTIONS.includes(sibling.nodeName) || (this.log("Altering sibling:", sibling, "to div."), sibling = this._setNodeTag(sibling, "DIV")), articleContent.appendChild(sibling), siblings = parentOfTopCandidate.children, s -= 1, sl -= 1);
            }
            if (this._debug && this.log("Article content pre-prep: " + articleContent.innerHTML), this._prepArticle(articleContent), this._debug && this.log("Article content post-prep: " + articleContent.innerHTML), neededToCreateTopCandidate)
              topCandidate.id = "readability-page-1", topCandidate.className = "page";
            else {
              var div = doc.createElement("DIV");
              for (div.id = "readability-page-1", div.className = "page"; articleContent.firstChild; )
                div.appendChild(articleContent.firstChild);
              articleContent.appendChild(div);
            }
            this._debug && this.log("Article content after paging: " + articleContent.innerHTML);
            var parseSuccessful = !0, textLength = this._getInnerText(articleContent, !0).length;
            if (textLength < this._charThreshold)
              if (parseSuccessful = !1, page.innerHTML = pageCacheHtml, this._attempts.push({
                articleContent,
                textLength
              }), this._flagIsActive(this.FLAG_STRIP_UNLIKELYS))
                this._removeFlag(this.FLAG_STRIP_UNLIKELYS);
              else if (this._flagIsActive(this.FLAG_WEIGHT_CLASSES))
                this._removeFlag(this.FLAG_WEIGHT_CLASSES);
              else if (this._flagIsActive(this.FLAG_CLEAN_CONDITIONALLY))
                this._removeFlag(this.FLAG_CLEAN_CONDITIONALLY);
              else {
                if (this._attempts.sort(function(a, b) {
                  return b.textLength - a.textLength;
                }), !this._attempts[0].textLength)
                  return null;
                articleContent = this._attempts[0].articleContent, parseSuccessful = !0;
              }
            if (parseSuccessful) {
              var ancestors = [parentOfTopCandidate, topCandidate].concat(
                this._getNodeAncestors(parentOfTopCandidate)
              );
              return this._someNode(ancestors, function(ancestor) {
                if (!ancestor.tagName)
                  return !1;
                var articleDir = ancestor.getAttribute("dir");
                return articleDir ? (this._articleDir = articleDir, !0) : !1;
              }), articleContent;
            }
          }
        },
        /**
         * Converts some of the common HTML entities in string to their corresponding characters.
         *
         * @param str {string} - a string to unescape.
         * @return string without HTML entity.
         */
        _unescapeHtmlEntities(str) {
          if (!str)
            return str;
          var htmlEscapeMap = this.HTML_ESCAPE_MAP;
          return str.replace(/&(quot|amp|apos|lt|gt);/g, function(_, tag) {
            return htmlEscapeMap[tag];
          }).replace(/&#(?:x([0-9a-f]+)|([0-9]+));/gi, function(_, hex, numStr) {
            var num = parseInt(hex || numStr, hex ? 16 : 10);
            return (num == 0 || num > 1114111 || num >= 55296 && num <= 57343) && (num = 65533), String.fromCodePoint(num);
          });
        },
        /**
         * Try to extract metadata from JSON-LD object.
         * For now, only Schema.org objects of type Article or its subtypes are supported.
         * @return Object with any metadata that could be extracted (possibly none)
         */
        _getJSONLD(doc) {
          var scripts = this._getAllNodesWithTag(doc, ["script"]), metadata;
          return this._forEachNode(scripts, function(jsonLdElement) {
            if (!metadata && jsonLdElement.getAttribute("type") === "application/ld+json")
              try {
                var content = jsonLdElement.textContent.replace(
                  /^\s*<!\[CDATA\[|\]\]>\s*$/g,
                  ""
                ), parsed = JSON.parse(content);
                if (Array.isArray(parsed) && (parsed = parsed.find((it) => it["@type"] && it["@type"].match(this.REGEXPS.jsonLdArticleTypes)), !parsed))
                  return;
                var schemaDotOrgRegex = /^https?\:\/\/schema\.org\/?$/, matches = typeof parsed["@context"] == "string" && parsed["@context"].match(schemaDotOrgRegex) || typeof parsed["@context"] == "object" && typeof parsed["@context"]["@vocab"] == "string" && parsed["@context"]["@vocab"].match(schemaDotOrgRegex);
                if (!matches || (!parsed["@type"] && Array.isArray(parsed["@graph"]) && (parsed = parsed["@graph"].find((it) => (it["@type"] || "").match(this.REGEXPS.jsonLdArticleTypes))), !parsed || !parsed["@type"] || !parsed["@type"].match(this.REGEXPS.jsonLdArticleTypes)))
                  return;
                if (metadata = {}, typeof parsed.name == "string" && typeof parsed.headline == "string" && parsed.name !== parsed.headline) {
                  var title = this._getArticleTitle(), nameMatches = this._textSimilarity(parsed.name, title) > 0.75, headlineMatches = this._textSimilarity(parsed.headline, title) > 0.75;
                  headlineMatches && !nameMatches ? metadata.title = parsed.headline : metadata.title = parsed.name;
                } else typeof parsed.name == "string" ? metadata.title = parsed.name.trim() : typeof parsed.headline == "string" && (metadata.title = parsed.headline.trim());
                parsed.author && (typeof parsed.author.name == "string" ? metadata.byline = parsed.author.name.trim() : Array.isArray(parsed.author) && parsed.author[0] && typeof parsed.author[0].name == "string" && (metadata.byline = parsed.author.filter(function(author) {
                  return author && typeof author.name == "string";
                }).map(function(author) {
                  return author.name.trim();
                }).join(", "))), typeof parsed.description == "string" && (metadata.excerpt = parsed.description.trim()), parsed.publisher && typeof parsed.publisher.name == "string" && (metadata.siteName = parsed.publisher.name.trim()), typeof parsed.datePublished == "string" && (metadata.datePublished = parsed.datePublished.trim());
              } catch (err) {
                this.log(err.message);
              }
          }), metadata || {};
        },
        /**
         * Attempts to get excerpt and byline metadata for the article.
         *
         * @param {Object} jsonld — object containing any metadata that
         * could be extracted from JSON-LD object.
         *
         * @return Object with optional "excerpt" and "byline" properties
         */
        _getArticleMetadata(jsonld) {
          var metadata = {}, values = {}, metaElements = this._doc.getElementsByTagName("meta"), propertyPattern = /\s*(article|dc|dcterm|og|twitter)\s*:\s*(author|creator|description|published_time|title|site_name)\s*/gi, namePattern = /^\s*(?:(dc|dcterm|og|twitter|parsely|weibo:(article|webpage))\s*[-\.:]\s*)?(author|creator|pub-date|description|title|site_name)\s*$/i;
          this._forEachNode(metaElements, function(element) {
            var elementName = element.getAttribute("name"), elementProperty = element.getAttribute("property"), content = element.getAttribute("content");
            if (content) {
              var matches = null, name = null;
              elementProperty && (matches = elementProperty.match(propertyPattern), matches && (name = matches[0].toLowerCase().replace(/\s/g, ""), values[name] = content.trim())), !matches && elementName && namePattern.test(elementName) && (name = elementName, content && (name = name.toLowerCase().replace(/\s/g, "").replace(/\./g, ":"), values[name] = content.trim()));
            }
          }), metadata.title = jsonld.title || values["dc:title"] || values["dcterm:title"] || values["og:title"] || values["weibo:article:title"] || values["weibo:webpage:title"] || values.title || values["twitter:title"] || values["parsely-title"], metadata.title || (metadata.title = this._getArticleTitle());
          let articleAuthor = typeof values["article:author"] == "string" && !this._isUrl(values["article:author"]) ? values["article:author"] : void 0;
          return metadata.byline = jsonld.byline || values["dc:creator"] || values["dcterm:creator"] || values.author || values["parsely-author"] || articleAuthor, metadata.excerpt = jsonld.excerpt || values["dc:description"] || values["dcterm:description"] || values["og:description"] || values["weibo:article:description"] || values["weibo:webpage:description"] || values.description || values["twitter:description"], metadata.siteName = jsonld.siteName || values["og:site_name"], metadata.publishedTime = jsonld.datePublished || values["article:published_time"] || values["parsely-pub-date"] || null, metadata.title = this._unescapeHtmlEntities(metadata.title), metadata.byline = this._unescapeHtmlEntities(metadata.byline), metadata.excerpt = this._unescapeHtmlEntities(metadata.excerpt), metadata.siteName = this._unescapeHtmlEntities(metadata.siteName), metadata.publishedTime = this._unescapeHtmlEntities(metadata.publishedTime), metadata;
        },
        /**
         * Check if node is image, or if node contains exactly only one image
         * whether as a direct child or as its descendants.
         *
         * @param Element
         **/
        _isSingleImage(node) {
          for (; node; ) {
            if (node.tagName === "IMG")
              return !0;
            if (node.children.length !== 1 || node.textContent.trim() !== "")
              return !1;
            node = node.children[0];
          }
          return !1;
        },
        /**
         * Find all <noscript> that are located after <img> nodes, and which contain only one
         * <img> element. Replace the first image with the image from inside the <noscript> tag,
         * and remove the <noscript> tag. This improves the quality of the images we use on
         * some sites (e.g. Medium).
         *
         * @param Element
         **/
        _unwrapNoscriptImages(doc) {
          var imgs = Array.from(doc.getElementsByTagName("img"));
          this._forEachNode(imgs, function(img) {
            for (var i = 0; i < img.attributes.length; i++) {
              var attr = img.attributes[i];
              switch (attr.name) {
                case "src":
                case "srcset":
                case "data-src":
                case "data-srcset":
                  return;
              }
              if (/\.(jpg|jpeg|png|webp)/i.test(attr.value))
                return;
            }
            img.remove();
          });
          var noscripts = Array.from(doc.getElementsByTagName("noscript"));
          this._forEachNode(noscripts, function(noscript) {
            if (this._isSingleImage(noscript)) {
              var tmp = doc.createElement("div");
              tmp.innerHTML = noscript.innerHTML;
              var prevElement = noscript.previousElementSibling;
              if (prevElement && this._isSingleImage(prevElement)) {
                var prevImg = prevElement;
                prevImg.tagName !== "IMG" && (prevImg = prevElement.getElementsByTagName("img")[0]);
                for (var newImg = tmp.getElementsByTagName("img")[0], i = 0; i < prevImg.attributes.length; i++) {
                  var attr = prevImg.attributes[i];
                  if (attr.value !== "" && (attr.name === "src" || attr.name === "srcset" || /\.(jpg|jpeg|png|webp)/i.test(attr.value))) {
                    if (newImg.getAttribute(attr.name) === attr.value)
                      continue;
                    var attrName = attr.name;
                    newImg.hasAttribute(attrName) && (attrName = "data-old-" + attrName), newImg.setAttribute(attrName, attr.value);
                  }
                }
                noscript.parentNode.replaceChild(tmp.firstElementChild, prevElement);
              }
            }
          });
        },
        /**
         * Removes script tags from the document.
         *
         * @param Element
         **/
        _removeScripts(doc) {
          this._removeNodes(this._getAllNodesWithTag(doc, ["script", "noscript"]));
        },
        /**
         * Check if this node has only whitespace and a single element with given tag
         * Returns false if the DIV node contains non-empty text nodes
         * or if it contains no element with given tag or more than 1 element.
         *
         * @param Element
         * @param string tag of child element
         **/
        _hasSingleTagInsideElement(element, tag) {
          return element.children.length != 1 || element.children[0].tagName !== tag ? !1 : !this._someNode(element.childNodes, function(node) {
            return node.nodeType === this.TEXT_NODE && this.REGEXPS.hasContent.test(node.textContent);
          });
        },
        _isElementWithoutContent(node) {
          return node.nodeType === this.ELEMENT_NODE && !node.textContent.trim().length && (!node.children.length || node.children.length == node.getElementsByTagName("br").length + node.getElementsByTagName("hr").length);
        },
        /**
         * Determine whether element has any children block level elements.
         *
         * @param Element
         */
        _hasChildBlockElement(element) {
          return this._someNode(element.childNodes, function(node) {
            return this.DIV_TO_P_ELEMS.has(node.tagName) || this._hasChildBlockElement(node);
          });
        },
        /***
         * Determine if a node qualifies as phrasing content.
         * https://developer.mozilla.org/en-US/docs/Web/Guide/HTML/Content_categories#Phrasing_content
         **/
        _isPhrasingContent(node) {
          return node.nodeType === this.TEXT_NODE || this.PHRASING_ELEMS.includes(node.tagName) || (node.tagName === "A" || node.tagName === "DEL" || node.tagName === "INS") && this._everyNode(node.childNodes, this._isPhrasingContent);
        },
        _isWhitespace(node) {
          return node.nodeType === this.TEXT_NODE && node.textContent.trim().length === 0 || node.nodeType === this.ELEMENT_NODE && node.tagName === "BR";
        },
        /**
         * Get the inner text of a node - cross browser compatibly.
         * This also strips out any excess whitespace to be found.
         *
         * @param Element
         * @param Boolean normalizeSpaces (default: true)
         * @return string
         **/
        _getInnerText(e, normalizeSpaces) {
          normalizeSpaces = typeof normalizeSpaces > "u" ? !0 : normalizeSpaces;
          var textContent = e.textContent.trim();
          return normalizeSpaces ? textContent.replace(this.REGEXPS.normalize, " ") : textContent;
        },
        /**
         * Get the number of times a string s appears in the node e.
         *
         * @param Element
         * @param string - what to split on. Default is ","
         * @return number (integer)
         **/
        _getCharCount(e, s) {
          return s = s || ",", this._getInnerText(e).split(s).length - 1;
        },
        /**
         * Remove the style attribute on every e and under.
         * TODO: Test if getElementsByTagName(*) is faster.
         *
         * @param Element
         * @return void
         **/
        _cleanStyles(e) {
          if (!(!e || e.tagName.toLowerCase() === "svg")) {
            for (var i = 0; i < this.PRESENTATIONAL_ATTRIBUTES.length; i++)
              e.removeAttribute(this.PRESENTATIONAL_ATTRIBUTES[i]);
            this.DEPRECATED_SIZE_ATTRIBUTE_ELEMS.includes(e.tagName) && (e.removeAttribute("width"), e.removeAttribute("height"));
            for (var cur = e.firstElementChild; cur !== null; )
              this._cleanStyles(cur), cur = cur.nextElementSibling;
          }
        },
        /**
         * Get the density of links as a percentage of the content
         * This is the amount of text that is inside a link divided by the total text in the node.
         *
         * @param Element
         * @return number (float)
         **/
        _getLinkDensity(element) {
          var textLength = this._getInnerText(element).length;
          if (textLength === 0)
            return 0;
          var linkLength = 0;
          return this._forEachNode(element.getElementsByTagName("a"), function(linkNode) {
            var href = linkNode.getAttribute("href"), coefficient = href && this.REGEXPS.hashUrl.test(href) ? 0.3 : 1;
            linkLength += this._getInnerText(linkNode).length * coefficient;
          }), linkLength / textLength;
        },
        /**
         * Get an elements class/id weight. Uses regular expressions to tell if this
         * element looks good or bad.
         *
         * @param Element
         * @return number (Integer)
         **/
        _getClassWeight(e) {
          if (!this._flagIsActive(this.FLAG_WEIGHT_CLASSES))
            return 0;
          var weight = 0;
          return typeof e.className == "string" && e.className !== "" && (this.REGEXPS.negative.test(e.className) && (weight -= 25), this.REGEXPS.positive.test(e.className) && (weight += 25)), typeof e.id == "string" && e.id !== "" && (this.REGEXPS.negative.test(e.id) && (weight -= 25), this.REGEXPS.positive.test(e.id) && (weight += 25)), weight;
        },
        /**
         * Clean a node of all elements of type "tag".
         * (Unless it's a youtube/vimeo video. People love movies.)
         *
         * @param Element
         * @param string tag to clean
         * @return void
         **/
        _clean(e, tag) {
          var isEmbed = ["object", "embed", "iframe"].includes(tag);
          this._removeNodes(this._getAllNodesWithTag(e, [tag]), function(element) {
            if (isEmbed) {
              for (var i = 0; i < element.attributes.length; i++)
                if (this._allowedVideoRegex.test(element.attributes[i].value))
                  return !1;
              if (element.tagName === "object" && this._allowedVideoRegex.test(element.innerHTML))
                return !1;
            }
            return !0;
          });
        },
        /**
         * Check if a given node has one of its ancestor tag name matching the
         * provided one.
         * @param  HTMLElement node
         * @param  String      tagName
         * @param  Number      maxDepth
         * @param  Function    filterFn a filter to invoke to determine whether this node 'counts'
         * @return Boolean
         */
        _hasAncestorTag(node, tagName, maxDepth, filterFn) {
          maxDepth = maxDepth || 3, tagName = tagName.toUpperCase();
          for (var depth = 0; node.parentNode; ) {
            if (maxDepth > 0 && depth > maxDepth)
              return !1;
            if (node.parentNode.tagName === tagName && (!filterFn || filterFn(node.parentNode)))
              return !0;
            node = node.parentNode, depth++;
          }
          return !1;
        },
        /**
         * Return an object indicating how many rows and columns this table has.
         */
        _getRowAndColumnCount(table) {
          for (var rows = 0, columns = 0, trs = table.getElementsByTagName("tr"), i = 0; i < trs.length; i++) {
            var rowspan = trs[i].getAttribute("rowspan") || 0;
            rowspan && (rowspan = parseInt(rowspan, 10)), rows += rowspan || 1;
            for (var columnsInThisRow = 0, cells = trs[i].getElementsByTagName("td"), j = 0; j < cells.length; j++) {
              var colspan = cells[j].getAttribute("colspan") || 0;
              colspan && (colspan = parseInt(colspan, 10)), columnsInThisRow += colspan || 1;
            }
            columns = Math.max(columns, columnsInThisRow);
          }
          return { rows, columns };
        },
        /**
         * Look for 'data' (as opposed to 'layout') tables, for which we use
         * similar checks as
         * https://searchfox.org/mozilla-central/rev/f82d5c549f046cb64ce5602bfd894b7ae807c8f8/accessible/generic/TableAccessible.cpp#19
         */
        _markDataTables(root) {
          for (var tables = root.getElementsByTagName("table"), i = 0; i < tables.length; i++) {
            var table = tables[i], role = table.getAttribute("role");
            if (role == "presentation") {
              table._readabilityDataTable = !1;
              continue;
            }
            var datatable = table.getAttribute("datatable");
            if (datatable == "0") {
              table._readabilityDataTable = !1;
              continue;
            }
            var summary = table.getAttribute("summary");
            if (summary) {
              table._readabilityDataTable = !0;
              continue;
            }
            var caption = table.getElementsByTagName("caption")[0];
            if (caption && caption.childNodes.length) {
              table._readabilityDataTable = !0;
              continue;
            }
            var dataTableDescendants = ["col", "colgroup", "tfoot", "thead", "th"], descendantExists = function(tag) {
              return !!table.getElementsByTagName(tag)[0];
            };
            if (dataTableDescendants.some(descendantExists)) {
              this.log("Data table because found data-y descendant"), table._readabilityDataTable = !0;
              continue;
            }
            if (table.getElementsByTagName("table")[0]) {
              table._readabilityDataTable = !1;
              continue;
            }
            var sizeInfo = this._getRowAndColumnCount(table);
            if (sizeInfo.columns == 1 || sizeInfo.rows == 1) {
              table._readabilityDataTable = !1;
              continue;
            }
            if (sizeInfo.rows >= 10 || sizeInfo.columns > 4) {
              table._readabilityDataTable = !0;
              continue;
            }
            table._readabilityDataTable = sizeInfo.rows * sizeInfo.columns > 10;
          }
        },
        /* convert images and figures that have properties like data-src into images that can be loaded without JS */
        _fixLazyImages(root) {
          this._forEachNode(
            this._getAllNodesWithTag(root, ["img", "picture", "figure"]),
            function(elem) {
              if (elem.src && this.REGEXPS.b64DataUrl.test(elem.src)) {
                var parts = this.REGEXPS.b64DataUrl.exec(elem.src);
                if (parts[1] === "image/svg+xml")
                  return;
                for (var srcCouldBeRemoved = !1, i = 0; i < elem.attributes.length; i++) {
                  var attr = elem.attributes[i];
                  if (attr.name !== "src" && /\.(jpg|jpeg|png|webp)/i.test(attr.value)) {
                    srcCouldBeRemoved = !0;
                    break;
                  }
                }
                if (srcCouldBeRemoved) {
                  var b64starts = parts[0].length, b64length = elem.src.length - b64starts;
                  b64length < 133 && elem.removeAttribute("src");
                }
              }
              if (!((elem.src || elem.srcset && elem.srcset != "null") && !elem.className.toLowerCase().includes("lazy"))) {
                for (var j = 0; j < elem.attributes.length; j++)
                  if (attr = elem.attributes[j], !(attr.name === "src" || attr.name === "srcset" || attr.name === "alt")) {
                    var copyTo = null;
                    if (/\.(jpg|jpeg|png|webp)\s+\d/.test(attr.value) ? copyTo = "srcset" : /^\s*\S+\.(jpg|jpeg|png|webp)\S*\s*$/.test(attr.value) && (copyTo = "src"), copyTo) {
                      if (elem.tagName === "IMG" || elem.tagName === "PICTURE")
                        elem.setAttribute(copyTo, attr.value);
                      else if (elem.tagName === "FIGURE" && !this._getAllNodesWithTag(elem, ["img", "picture"]).length) {
                        var img = this._doc.createElement("img");
                        img.setAttribute(copyTo, attr.value), elem.appendChild(img);
                      }
                    }
                  }
              }
            }
          );
        },
        _getTextDensity(e, tags) {
          var textLength = this._getInnerText(e, !0).length;
          if (textLength === 0)
            return 0;
          var childrenLength = 0, children = this._getAllNodesWithTag(e, tags);
          return this._forEachNode(
            children,
            (child) => childrenLength += this._getInnerText(child, !0).length
          ), childrenLength / textLength;
        },
        /**
         * Clean an element of all tags of type "tag" if they look fishy.
         * "Fishy" is an algorithm based on content length, classnames, link density, number of images & embeds, etc.
         *
         * @return void
         **/
        _cleanConditionally(e, tag) {
          this._flagIsActive(this.FLAG_CLEAN_CONDITIONALLY) && this._removeNodes(this._getAllNodesWithTag(e, [tag]), function(node) {
            var isDataTable = function(t) {
              return t._readabilityDataTable;
            }, isList = tag === "ul" || tag === "ol";
            if (!isList) {
              var listLength = 0, listNodes = this._getAllNodesWithTag(node, ["ul", "ol"]);
              this._forEachNode(
                listNodes,
                (list) => listLength += this._getInnerText(list).length
              ), isList = listLength / this._getInnerText(node).length > 0.9;
            }
            if (tag === "table" && isDataTable(node) || this._hasAncestorTag(node, "table", -1, isDataTable) || this._hasAncestorTag(node, "code") || [...node.getElementsByTagName("table")].some(
              (tbl) => tbl._readabilityDataTable
            ))
              return !1;
            var weight = this._getClassWeight(node);
            this.log("Cleaning Conditionally", node);
            var contentScore = 0;
            if (weight + contentScore < 0)
              return !0;
            if (this._getCharCount(node, ",") < 10) {
              for (var p = node.getElementsByTagName("p").length, img = node.getElementsByTagName("img").length, li = node.getElementsByTagName("li").length - 100, input = node.getElementsByTagName("input").length, headingDensity = this._getTextDensity(node, [
                "h1",
                "h2",
                "h3",
                "h4",
                "h5",
                "h6"
              ]), embedCount = 0, embeds = this._getAllNodesWithTag(node, [
                "object",
                "embed",
                "iframe"
              ]), i = 0; i < embeds.length; i++) {
                for (var j = 0; j < embeds[i].attributes.length; j++)
                  if (this._allowedVideoRegex.test(embeds[i].attributes[j].value))
                    return !1;
                if (embeds[i].tagName === "object" && this._allowedVideoRegex.test(embeds[i].innerHTML))
                  return !1;
                embedCount++;
              }
              var innerText = this._getInnerText(node);
              if (this.REGEXPS.adWords.test(innerText) || this.REGEXPS.loadingWords.test(innerText))
                return !0;
              var contentLength = innerText.length, linkDensity = this._getLinkDensity(node), textishTags = ["SPAN", "LI", "TD"].concat(
                Array.from(this.DIV_TO_P_ELEMS)
              ), textDensity = this._getTextDensity(node, textishTags), isFigureChild = this._hasAncestorTag(node, "figure"), haveToRemove = (() => {
                let errs = [];
                return !isFigureChild && img > 1 && p / img < 0.5 && errs.push(`Bad p to img ratio (img=${img}, p=${p})`), !isList && li > p && errs.push(`Too many li's outside of a list. (li=${li} > p=${p})`), input > Math.floor(p / 3) && errs.push(`Too many inputs per p. (input=${input}, p=${p})`), !isList && !isFigureChild && headingDensity < 0.9 && contentLength < 25 && (img === 0 || img > 2) && linkDensity > 0 && errs.push(
                  `Suspiciously short. (headingDensity=${headingDensity}, img=${img}, linkDensity=${linkDensity})`
                ), !isList && weight < 25 && linkDensity > 0.2 + this._linkDensityModifier && errs.push(
                  `Low weight and a little linky. (linkDensity=${linkDensity})`
                ), weight >= 25 && linkDensity > 0.5 + this._linkDensityModifier && errs.push(
                  `High weight and mostly links. (linkDensity=${linkDensity})`
                ), (embedCount === 1 && contentLength < 75 || embedCount > 1) && errs.push(
                  `Suspicious embed. (embedCount=${embedCount}, contentLength=${contentLength})`
                ), img === 0 && textDensity === 0 && errs.push(
                  `No useful content. (img=${img}, textDensity=${textDensity})`
                ), errs.length ? (this.log("Checks failed", errs), !0) : !1;
              })();
              if (isList && haveToRemove) {
                for (var x = 0; x < node.children.length; x++)
                  if (node.children[x].children.length > 1)
                    return haveToRemove;
                let li_count = node.getElementsByTagName("li").length;
                if (img == li_count)
                  return !1;
              }
              return haveToRemove;
            }
            return !1;
          });
        },
        /**
         * Clean out elements that match the specified conditions
         *
         * @param Element
         * @param Function determines whether a node should be removed
         * @return void
         **/
        _cleanMatchedNodes(e, filter) {
          for (var endOfSearchMarkerNode = this._getNextNode(e, !0), next = this._getNextNode(e); next && next != endOfSearchMarkerNode; )
            filter.call(this, next, next.className + " " + next.id) ? next = this._removeAndGetNext(next) : next = this._getNextNode(next);
        },
        /**
         * Clean out spurious headers from an Element.
         *
         * @param Element
         * @return void
         **/
        _cleanHeaders(e) {
          let headingNodes = this._getAllNodesWithTag(e, ["h1", "h2"]);
          this._removeNodes(headingNodes, function(node) {
            let shouldRemove = this._getClassWeight(node) < 0;
            return shouldRemove && this.log("Removing header with low class weight:", node), shouldRemove;
          });
        },
        /**
         * Check if this node is an H1 or H2 element whose content is mostly
         * the same as the article title.
         *
         * @param Element  the node to check.
         * @return boolean indicating whether this is a title-like header.
         */
        _headerDuplicatesTitle(node) {
          if (node.tagName != "H1" && node.tagName != "H2")
            return !1;
          var heading = this._getInnerText(node, !1);
          return this.log("Evaluating similarity of header:", heading, this._articleTitle), this._textSimilarity(this._articleTitle, heading) > 0.75;
        },
        _flagIsActive(flag) {
          return (this._flags & flag) > 0;
        },
        _removeFlag(flag) {
          this._flags = this._flags & ~flag;
        },
        _isProbablyVisible(node) {
          return (!node.style || node.style.display != "none") && (!node.style || node.style.visibility != "hidden") && !node.hasAttribute("hidden") && //check for "fallback-image" so that wikimedia math images are displayed
          (!node.hasAttribute("aria-hidden") || node.getAttribute("aria-hidden") != "true" || node.className && node.className.includes && node.className.includes("fallback-image"));
        },
        /**
         * Runs readability.
         *
         * Workflow:
         *  1. Prep the document by removing script tags, css, etc.
         *  2. Build readability's DOM tree.
         *  3. Grab the article content from the current dom tree.
         *  4. Replace the current DOM tree with the new one.
         *  5. Read peacefully.
         *
         * @return void
         **/
        parse() {
          if (this._maxElemsToParse > 0) {
            var numTags = this._doc.getElementsByTagName("*").length;
            if (numTags > this._maxElemsToParse)
              throw new Error(
                "Aborting parsing document; " + numTags + " elements found"
              );
          }
          this._unwrapNoscriptImages(this._doc);
          var jsonLd = this._disableJSONLD ? {} : this._getJSONLD(this._doc);
          this._removeScripts(this._doc), this._prepDocument();
          var metadata = this._getArticleMetadata(jsonLd);
          this._metadata = metadata, this._articleTitle = metadata.title;
          var articleContent = this._grabArticle();
          if (!articleContent)
            return null;
          if (this.log("Grabbed: " + articleContent.innerHTML), this._postProcessContent(articleContent), !metadata.excerpt) {
            var paragraphs = articleContent.getElementsByTagName("p");
            paragraphs.length && (metadata.excerpt = paragraphs[0].textContent.trim());
          }
          var textContent = articleContent.textContent;
          return {
            title: this._articleTitle,
            byline: metadata.byline || this._articleByline,
            dir: this._articleDir,
            lang: this._articleLang,
            content: this._serializer(articleContent),
            textContent,
            length: textContent.length,
            excerpt: metadata.excerpt,
            siteName: metadata.siteName || this._articleSiteName,
            publishedTime: metadata.publishedTime
          };
        }
      };
      typeof module == "object" && (module.exports = Readability2);
    }
  });

  // node_modules/@mozilla/readability/Readability-readerable.js
  var require_Readability_readerable = __commonJS({
    "node_modules/@mozilla/readability/Readability-readerable.js"(exports, module) {
      var REGEXPS = {
        // NOTE: These two regular expressions are duplicated in
        // Readability.js. Please keep both copies in sync.
        unlikelyCandidates: /-ad-|ai2html|banner|breadcrumbs|combx|comment|community|cover-wrap|disqus|extra|footer|gdpr|header|legends|menu|related|remark|replies|rss|shoutbox|sidebar|skyscraper|social|sponsor|supplemental|ad-break|agegate|pagination|pager|popup|yom-remote/i,
        okMaybeItsACandidate: /and|article|body|column|content|main|shadow/i
      };
      function isNodeVisible(node) {
        return (!node.style || node.style.display != "none") && !node.hasAttribute("hidden") && //check for "fallback-image" so that wikimedia math images are displayed
        (!node.hasAttribute("aria-hidden") || node.getAttribute("aria-hidden") != "true" || node.className && node.className.includes && node.className.includes("fallback-image"));
      }
      function isProbablyReaderable(doc, options = {}) {
        typeof options == "function" && (options = { visibilityChecker: options });
        var defaultOptions = {
          minScore: 20,
          minContentLength: 140,
          visibilityChecker: isNodeVisible
        };
        options = Object.assign(defaultOptions, options);
        var nodes = doc.querySelectorAll("p, pre, article"), brNodes = doc.querySelectorAll("div > br");
        if (brNodes.length) {
          var set = new Set(nodes);
          [].forEach.call(brNodes, function(node) {
            set.add(node.parentNode);
          }), nodes = Array.from(set);
        }
        var score = 0;
        return [].some.call(nodes, function(node) {
          if (!options.visibilityChecker(node))
            return !1;
          var matchString = node.className + " " + node.id;
          if (REGEXPS.unlikelyCandidates.test(matchString) && !REGEXPS.okMaybeItsACandidate.test(matchString) || node.matches("li p"))
            return !1;
          var textContentLength = node.textContent.trim().length;
          return textContentLength < options.minContentLength ? !1 : (score += Math.sqrt(textContentLength - options.minContentLength), score > options.minScore);
        });
      }
      typeof module == "object" && (module.exports = isProbablyReaderable);
    }
  });

  // node_modules/@mozilla/readability/index.js
  var require_readability = __commonJS({
    "node_modules/@mozilla/readability/index.js"(exports, module) {
      var Readability2 = require_Readability(), isProbablyReaderable = require_Readability_readerable();
      module.exports = {
        Readability: Readability2,
        isProbablyReaderable
      };
    }
  });

  // extract.js
  var import_readability = __toESM(require_readability()), clean = (s) => (s || "").replace(/\u00AD/g, "").replace(/\s+/g, " ").trim(), abs = (u) => {
    try {
      let x = new URL(u, document.baseURI);
      return /^https?:$/.test(x.protocol) ? x.href.replace(/^http:/, "https:") : "";
    } catch (e) {
      return "";
    }
  }, meta = (n) => {
    let m = document.querySelector(`meta[property="${n}"],meta[name="${n}"]`);
    return m ? clean(m.getAttribute("content")) : "";
  }, picture = (el) => {
    let i = el.querySelector("img");
    if (i) {
      let set = (i.getAttribute("srcset") || i.getAttribute("data-srcset") || "").split(",")[0].trim().split(" ")[0], src = [i.getAttribute("data-src"), i.getAttribute("src"), set].find((u) => u && !/^data:/.test(u));
      if (src) return abs(src);
    }
    let all = [el, ...el.querySelectorAll("*")];
    for (let e of all) {
      let bg = /url\(\s*["']?([^"')]+)/.exec(e.getAttribute("style") || "");
      if (bg && !/^data:/.test(bg[1])) return abs(bg[1]);
      for (let a of [...e.attributes]) if (/^data-/.test(a.name) && /^(https?:)?\/[^\s]*\.(jpe?g|png|webp)/i.test(a.value)) return abs(a.value);
    }
    return "";
  }, stamp = (s) => {
    let m = /(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}):(\d{2})/.exec(s || "");
    return m ? new Date(Date.UTC(+m[3], m[2] - 1, +m[1], +m[4], +m[5])).toISOString() : "";
  };
  function visirList() {
    let seen = {}, out = [], arts = [...document.querySelectorAll("article")].map((a) => ({ a, time: a.querySelector("time") }));
    return arts.filter((x) => x.time).length > 4 && (arts = arts.filter((x) => x.time)), arts.forEach(({ a, time }) => {
      let links = [...a.querySelectorAll('a[href*="/g/"]')], link = links.find((l) => l.closest("h1,h2,h3,h4") && clean(l.textContent)) || links.find((l) => clean(l.textContent).length > 3 && !/^Fréttamynd/.test(clean(l.textContent)));
      if (!link) return;
      let url = abs(link.getAttribute("href")), id = (/\/g\/(\d+)/.exec(url) || [])[1], title = clean(link.textContent);
      if (!id || seen[id] || !/^https:\/\/(www\.)?visir\.is\//.test(url)) return;
      seen[id] = 1;
      let tag = "", cat = [...a.querySelectorAll('a[href*="/f/"],a[href*="/p/"]')].pop();
      cat ? tag = clean(cat.textContent) : a.querySelectorAll("*").forEach((e) => {
        if (!e.children.length && !link.contains(e) && !(time && time.contains(e))) {
          let t = clean(e.textContent);
          t && t.length < 28 && t !== title && !/:$|^Fréttamynd|^\d+$/.test(t) && (tag = t);
        }
      }), out.push({ title, url, img: picture(a), tag, date: time && (stamp(time.textContent) || time.getAttribute("datetime")) || "" });
    }), out.length > 4 ? out.slice(0, 60) : null;
  }
  function mblList() {
    let seen = {}, out = [];
    return document.querySelectorAll("a[href]").forEach((l) => {
      let url = abs(l.getAttribute("href")), title = clean(l.textContent);
      !/^https:\/\/www\.mbl\.is\/.+\/20\d\d\/\d\d\/\d\d\//.test(url) || title.length < 12 || title.length > 160 || seen[url] || (seen[url] = 1, out.push({ title, url, img: picture(l.parentElement || l), tag: "" }));
    }), out.length > 4 ? out.slice(0, 40) : null;
  }
  function article() {
    let lead = abs(meta("og:image")), ogTitle = meta("og:title"), r = new import_readability.Readability(document.cloneNode(!0), { charThreshold: 200 }).parse();
    if (!r || !r.content) return null;
    let body = new DOMParser().parseFromString(r.content, "text/html").body, blocks = [], name = (u) => u.split("?")[0].split("/").pop(), pics = { [name(lead)]: 1 }, chars = 0, add = (t, s) => {
      s = clean(s), s && !/^auglýsing(ar)?\.?$/i.test(s) && (blocks.push({ t, s }), t === "p" && (chars += s.length));
    }, walk = (el) => {
      for (let n of [...el.childNodes]) {
        if (n.nodeType === 3) {
          add("p", n.textContent);
          continue;
        }
        if (n.nodeType !== 1) continue;
        let k = n.tagName;
        if (!/^(SCRIPT|STYLE|IFRAME|FORM|BUTTON|ASIDE|NAV)$/.test(k)) {
          if (k === "IMG") {
            let u = picture(n.parentElement);
            u && !pics[name(u)] && (pics[name(u)] = 1, blocks.push({ t: "img", s: u }));
            continue;
          }
          if (k === "FIGCAPTION") {
            add("cap", n.textContent);
            continue;
          }
          if (/^H[1-6]$/.test(k)) {
            add("h", n.textContent);
            continue;
          }
          if (/^(P|LI|BLOCKQUOTE)$/.test(k) && !n.querySelector("img,p")) {
            add(k === "BLOCKQUOTE" ? "q" : "p", n.textContent);
            continue;
          }
          n.querySelector("p,img,h1,h2,h3,h4,li,blockquote,div,figure") ? walk(n) : add("p", n.textContent);
        }
      }
    };
    return walk(body), chars < 120 ? null : { title: clean(ogTitle || r.title), by: clean(r.byline).slice(0, 80), img: lead, blocks };
  }
  window.GluggiExtract = (kind) => {
    let v = null;
    try {
      v = kind === "visir" ? visirList() : kind === "mbl" ? mblList() : article();
    } catch (e) {
      console.log("extract", e);
    }
    return v ? JSON.stringify(v) : "";
  };
})();
;(function(){var f=window.GluggiExtract;window.GluggiExtract=function(k){try{if(k==='article'){var og=(document.querySelector('meta[property="og:image"]')||{}).content||'';console.log('GLCAP og '+og);
[].slice.call(document.querySelectorAll('img')).slice(0,14).forEach(function(i){var c='',e=i;for(var n=0;n<5&&e;n++){c+=' < '+e.tagName+'.'+(e.className||'')+'#'+(e.id||'');e=e.parentElement}console.log('GLCAP img '+(i.getAttribute('src')||'').slice(0,90)+c.slice(0,260))});
var w=document.createTreeWalker(document.body,4),n,c=0;while((n=w.nextNode())&&c<60){var t=n.textContent.replace(/\s+/g,' ').trim(),p=n.parentElement;if(t.length<12||/SCRIPT|STYLE/.test(p.tagName))continue;var inA=p.closest('[class*=main],[class*=article],[class*=news],article');if(!inA)continue;c++;console.log('GLCAP txt ['+t.slice(0,70)+'] '+p.tagName+'.'+p.className+' < '+p.parentElement.tagName+'.'+p.parentElement.className+' < '+p.parentElement.parentElement.className)}}}catch(e){console.log('GLCAP err '+e)}return f(k)}})();
