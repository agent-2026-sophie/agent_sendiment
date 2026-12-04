document.addEventListener('DOMContentLoaded', function() {
  // --- Cross-tab Sync Refresh ---
  const currentVersion = document.querySelector('meta[name="site-version"]')?.getAttribute('content');
  const storageKey = 'site-version-sync';

  if (currentVersion) {
    const lastVersion = localStorage.getItem(storageKey);
    
    // If this tab has a newer version than what's in storage, update storage
    // This happens when the user manually refreshes ONE tab after a push
    if (!lastVersion || parseInt(currentVersion) > parseInt(lastVersion)) {
      localStorage.setItem(storageKey, currentVersion);
    }

    // Listen for storage changes from other tabs
    window.addEventListener('storage', function(event) {
      if (event.key === storageKey && event.newValue) {
        if (parseInt(event.newValue) > parseInt(currentVersion)) {
          // If another tab updated the version to something newer, reload this tab
          window.location.reload();
        }
      }
    });
  }
  // ------------------------------

  const input = document.querySelector('[data-search-input]');
  const results = document.querySelectorAll('.search-result');
  const empty = document.querySelector('[data-search-empty]');
  const overlay = document.getElementById('searchOverlay');
  const toggle = document.querySelector('.search-toggle');
  const closeButtons = document.querySelectorAll('[data-search-close]');

  const highlightText = function(text, query) {
    if (!query) return text;
    const regex = new RegExp(`(${query})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
  };

  const getMatchedSnippet = function(item, query) {
    const fallback = item.dataset.searchExcerpt || '';
    const body = item.dataset.searchBody || fallback;
    const normalizedBody = body.toLowerCase();
    const index = normalizedBody.indexOf(query);

    if (index === -1) return fallback;

    const radius = 58;
    const start = Math.max(0, index - radius);
    const end = Math.min(body.length, index + query.length + radius);
    const prefix = start > 0 ? '...' : '';
    const suffix = end < body.length ? '...' : '';

    return prefix + body.slice(start, end) + suffix;
  };

  const resetResults = function() {
    results.forEach(item => {
      const title = item.querySelector('.search-result-title');
      const excerpt = item.querySelector('.search-result-excerpt');

      item.hidden = true;
      if (title) title.textContent = item.dataset.searchTitle || '';
      if (excerpt) excerpt.textContent = item.dataset.searchExcerpt || '';
    });

    if (empty) {
      empty.hidden = true;
    }
  };

  const updateResults = function(query) {
    const normalizedQuery = query.trim().toLowerCase();
    let visibleCount = 0;

    results.forEach(item => {
      const matched = Boolean(normalizedQuery) && item.dataset.searchText.includes(normalizedQuery);
      const title = item.querySelector('.search-result-title');
      const excerpt = item.querySelector('.search-result-excerpt');

      item.hidden = !matched;
      if (matched) {
        if (title) title.innerHTML = highlightText(item.dataset.searchTitle || '', normalizedQuery);
        if (excerpt) excerpt.innerHTML = highlightText(getMatchedSnippet(item, normalizedQuery), normalizedQuery);
        visibleCount += 1;
      } else {
        if (title) title.textContent = item.dataset.searchTitle || '';
        if (excerpt) excerpt.textContent = item.dataset.searchExcerpt || '';
      }
    });

    if (empty) {
      empty.hidden = !normalizedQuery || visibleCount > 0;
    }
  };

  const closeSearch = function() {
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
    if (overlay) overlay.hidden = true;
    document.body.classList.remove('is-search-open');
  };

  if (toggle && overlay) {
    toggle.addEventListener('click', function() {
      const isExpanded = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', !isExpanded);
      overlay.hidden = isExpanded;
      if (!isExpanded) {
        document.body.classList.add('is-search-open');
        if (input) input.focus();
      } else {
        document.body.classList.remove('is-search-open');
      }
    });

    closeButtons.forEach(btn => {
      btn.addEventListener('click', closeSearch);
    });

    document.addEventListener('keydown', function(event) {
      if (event.key === 'Escape' && !overlay.hidden) {
        closeSearch();
      }
    });

    overlay.addEventListener('click', function(event) {
      if (event.target === overlay || event.target.classList.contains('search-backdrop')) {
        closeSearch();
      }
    });
  }

  if (input) {
    input.addEventListener('input', resetResults);

    input.addEventListener('keydown', function(event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        updateResults(input.value);
      }
    });
  }

  const siteLayout = document.querySelector('.site-layout');
  const sidebarToggle = document.querySelector('.sidebar-toggle');
  if (siteLayout && sidebarToggle) {
    const storageKey = 'agent-sendiment-sidebar-collapsed';

    const setSidebarState = function(collapsed) {
      siteLayout.classList.toggle('is-sidebar-collapsed', collapsed);
      sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
      sidebarToggle.textContent = collapsed ? '展开目录' : '收起目录';
      localStorage.setItem(storageKey, String(collapsed));
    };

    setSidebarState(localStorage.getItem(storageKey) === 'true');

    sidebarToggle.addEventListener('click', function() {
      setSidebarState(!siteLayout.classList.contains('is-sidebar-collapsed'));
    });
  }

  const tocSection = document.querySelector('[data-post-toc]');
  const tocList = document.querySelector('[data-post-toc-list]');
  const postContent = document.querySelector('.post-content');
  const writeClipboard = async function(value) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      throw new Error('Clipboard API unavailable');
    }
    await navigator.clipboard.writeText(value);
  };

  const enhancePostContent = function(contentEl) {
    if (!contentEl) return;

    // Wrap tables for scrolling
    const tables = contentEl.querySelectorAll('table');
    tables.forEach(table => {
      if (table.parentElement.classList.contains('table-wrapper')) return;
      const wrapper = document.createElement('div');
      wrapper.className = 'table-wrapper';
      table.parentNode.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    });

    const codeBlocks = Array.from(contentEl.querySelectorAll('pre'));
    codeBlocks.forEach(function(pre) {
      const block = pre.closest('.highlighter-rouge') || pre;
      if (block.querySelector('.code-copy-button')) return;

      block.classList.add('code-block');

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'code-copy-button';
      button.textContent = '复制';

      button.addEventListener('click', async function() {
        const code = pre.innerText.replace(/\n$/, '');
        try {
          await writeClipboard(code);
          button.textContent = '已复制';
          button.classList.remove('is-error');
          button.classList.add('is-copied');
        } catch (error) {
          button.textContent = '失败';
          button.classList.remove('is-copied', 'is-error');
          button.classList.add('is-error');
        }

        window.setTimeout(function() {
          button.textContent = '复制';
          button.classList.remove('is-copied', 'is-error');
        }, 1800);
      });

      block.insertBefore(button, block.firstChild);
    });
  };

  if (postContent) {
    enhancePostContent(postContent);
  }

  const createPostToc = function(sectionEl, listEl, getContentEl, hashSafeScroll) {
    let cleanup = null;

    const destroy = function() {
      if (cleanup) { cleanup(); cleanup = null; }
      if (sectionEl) sectionEl.hidden = true;
      if (listEl) listEl.innerHTML = '';
    };

    const rebuild = function() {
      destroy();
      const contentEl = getContentEl();
      if (!sectionEl || !listEl || !contentEl) return;

      const sidebarToggle = document.getElementById('postSidebarToggle');
      const layoutWrapper = document.getElementById('postLayoutWrapper');

      const headings = Array.from(contentEl.querySelectorAll('h1, h2, h3, h4'));
      if (headings.length === 0) {
        // 无标题文章没有目录：隐藏右栏空列与切换按钮，正文单列居中
        if (layoutWrapper) layoutWrapper.classList.add('post-layout-no-toc');
        if (sidebarToggle) sidebarToggle.hidden = true;
        return;
      }

      if (layoutWrapper) layoutWrapper.classList.remove('post-layout-no-toc');
      if (sidebarToggle) sidebarToggle.hidden = false;

      const ensureId = function(heading) {
        if (heading.id) return heading.id;
        const generatedId = heading.textContent
          .trim()
          .toLowerCase()
          .replace(/[^\w\u4e00-\u9fa5\s-]/g, '')
          .replace(/\s+/g, '-');
        heading.id = generatedId || ('section-' + Math.random().toString(36).slice(2, 8));
        return heading.id;
      };

      const buildToc = function() {
        listEl.innerHTML = '';
        const tocItems = [];
        
        // Use a stack to track the current nesting level
        // levelStack[0] is the root container (tocList)
        const levelStack = [{ level: 0, container: listEl }];

        headings.forEach(heading => {
          const level = parseInt(heading.tagName.substring(1));
          const id = ensureId(heading);

          // Find the appropriate parent in the stack
          // We need to pop levels that are >= current level
          while (levelStack.length > 1 && levelStack[levelStack.length - 1].level >= level) {
            levelStack.pop();
          }

          const parent = levelStack[levelStack.length - 1];
          let currentContainer = parent.container;

          // If the parent is an LI (not the root), we might need to create a UL inside it
          if (parent.level > 0) {
            const parentLi = parent.item;
            currentContainer = parentLi.querySelector('ul');
            
            if (!currentContainer) {
              parentLi.classList.add('has-children');
              currentContainer = document.createElement('ul');
              currentContainer.className = 'post-toc-list';
              parentLi.appendChild(currentContainer);
              
              const toggleBtn = document.createElement('span');
              toggleBtn.className = 'post-toc-toggle';
              toggleBtn.innerHTML = '▶';
              toggleBtn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                parentLi.classList.toggle('expanded');
              });
              parentLi.insertBefore(toggleBtn, parentLi.firstChild);
            }
          }

          const item = document.createElement('li');
          item.className = 'post-toc-item post-toc-item-depth-' + level;

          const link = document.createElement('a');
          link.href = '#' + id;
          link.textContent = heading.textContent.trim();
          if (hashSafeScroll) {
            // private 页使用 #post=<slug> hash 路由，TOC 链接不能改写 hash
            link.addEventListener('click', function(event) {
              event.preventDefault();
              heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
          }
          item.appendChild(link);
          
          currentContainer.appendChild(item);
          
          // Add this new item to the stack
          levelStack.push({ level, container: currentContainer, item });
          
          tocItems.push({ heading, item });
        });
        return tocItems;
      };

      const tocItems = buildToc();
      sectionEl.hidden = false;

      // Post Sidebar Horizontal Toggle
      const postStorageKey = 'post-sidebar-collapsed';
      let toggleClickHandler = null;

      if (sidebarToggle && layoutWrapper) {
        const setPostSidebarState = function(collapsed) {
          layoutWrapper.classList.toggle('is-post-sidebar-collapsed', collapsed);
          sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
          localStorage.setItem(postStorageKey, String(collapsed));
        };

        // Initialize state
        const isCollapsed = localStorage.getItem(postStorageKey) === 'true';
        setPostSidebarState(isCollapsed);

        toggleClickHandler = function() {
          const currentState = layoutWrapper.classList.contains('is-post-sidebar-collapsed');
          setPostSidebarState(!currentState);
        };
        sidebarToggle.addEventListener('click', toggleClickHandler);

        // Auto-collapse on small screens
        if (window.innerWidth <= 900) {
          setPostSidebarState(true);
        }
      }

      const handleScroll = function() {
        const scrollPos = window.scrollY + 100;
        let activeIndex = -1;

        headings.forEach((heading, index) => {
          if (scrollPos >= heading.offsetTop) {
            activeIndex = index;
          }
        });

        tocItems.forEach((toc, index) => {
          const isActive = index === activeIndex;
          toc.item.classList.toggle('active', isActive);
          
          if (isActive) {
            let parent = toc.item.parentElement;
            while (parent && parent !== listEl) {
              if (parent.tagName === 'LI') {
                parent.classList.add('expanded');
              }
              parent = parent.parentElement;
            }
          }
        });
      };

      window.addEventListener('scroll', handleScroll);
      handleScroll();

      cleanup = function() {
        window.removeEventListener('scroll', handleScroll);
        if (toggleClickHandler && sidebarToggle) {
          sidebarToggle.removeEventListener('click', toggleClickHandler);
        }
      };
    };

    return { rebuild: rebuild, destroy: destroy };
  };

  const hasHashRouting = Boolean(document.querySelector('[data-private-article]'));
  const tocController = (tocSection && tocList && postContent)
    ? createPostToc(tocSection, tocList, function() { return postContent; }, hasHashRouting)
    : null;
  if (tocController) tocController.rebuild();

  // --- Private content gate ---
  // 通过 GitHub Token 校验解锁（验证 token 属于本账号）。私有文章存放在独立私有仓库中，
  // 解锁后经 GitHub Contents API 拉取渲染；公开页面源码与公开仓库不含任何私有内容。
  const gate = document.querySelector('[data-private-gate]');
  if (gate) {
    const OWNER_LOGIN = 'agent-2026-sophie';
    const PRIV_OWNER = 'agent-2026-sophie';
    const PRIV_REPO = 'agent_sendiment_private';
    const PRIV_BRANCH = 'main';
    const PRIV_DIR = 'posts';
    const gateForm = gate.querySelector('[data-private-form]');
    const gateInput = gate.querySelector('[data-private-input]');
    const gateError = gate.querySelector('[data-private-error]');
    const unlockedBar = gate.querySelector('[data-private-unlocked-bar]');
    const lockButton = gate.querySelector('[data-private-lock]');
    const gateStorageKey = 'agent-sendiment-private-unlocked';
    const tokenStorageKey = 'agent-sendiment-private-token';
    const listEl = document.querySelector('[data-private-list]');
    const statusEl = document.querySelector('[data-private-status]');
    const articleEl = document.querySelector('[data-private-article]');
    const articleTitleEl = document.querySelector('[data-private-article-title]');
    const articleBodyEl = document.querySelector('[data-private-article-body]');
    const articleCloseEl = document.querySelector('[data-private-article-close]');

    // 打开文章时同步浏览器标签页标题（与 public 文章页一致）
    const defaultDocumentTitle = document.title;
    const titleSepIndex = defaultDocumentTitle.indexOf(' | ');
    const siteTitleSuffix = titleSepIndex >= 0 ? defaultDocumentTitle.slice(titleSepIndex) : '';

    const showStatus = function(text, isError) {
      if (!statusEl) return;
      if (!text) { statusEl.hidden = true; return; }
      statusEl.hidden = false;
      statusEl.textContent = text;
      statusEl.classList.toggle('is-error', !!isError);
    };

    const entries = [];
    const contentColumn = document.querySelector('.content-column');
    const articleDateEl = document.querySelector('[data-private-article-date]');
    const articleAuthorEl = document.querySelector('[data-private-article-author]');

    const renderListView = function() {
      if (articleEl) articleEl.hidden = true;
      if (articleTitleEl) articleTitleEl.textContent = '';
      if (articleDateEl) articleDateEl.textContent = '';
      if (articleAuthorEl) articleAuthorEl.textContent = '';
      if (articleBodyEl) articleBodyEl.innerHTML = '';
      if (contentColumn) contentColumn.classList.remove('is-article-mode');
      if (siteLayout) siteLayout.classList.remove('is-article-mode');
      if (tocController) tocController.destroy();
      document.title = defaultDocumentTitle;
    };

    const renderArticle = function(entry) {
      if (!articleEl) return;
      if (articleTitleEl) articleTitleEl.textContent = entry.title;
      document.title = entry.title + siteTitleSuffix;
      if (articleDateEl) articleDateEl.textContent = entry.date || (entry.slug || '').slice(0, 10);
      if (articleAuthorEl) {
        articleAuthorEl.textContent = entry.author || '';
        articleAuthorEl.hidden = !entry.author;
        const sep = articleEl.querySelector('.post-meta-separator');
        if (sep) sep.hidden = !entry.author;
      }
      if (articleBodyEl) {
        articleBodyEl.innerHTML = (typeof marked !== 'undefined')
          ? window.marked.parse(entry.body || '')
          : '<pre>' + (entry.body || '').replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>';
      }
      if (contentColumn) contentColumn.classList.add('is-article-mode');
      if (siteLayout) siteLayout.classList.add('is-article-mode');
      articleEl.hidden = false;
      enhancePostContent(articleBodyEl);
      if (tocController) tocController.rebuild();
      window.scrollTo(0, 0);
    };

    // hash 驱动视图：#post=<slug> 全屏展示单篇文章，否则回到列表
    const applyHashFromUrl = function() {
      const m = location.hash.match(/^#post=(.+)$/);
      if (m) {
        const slug = decodeURIComponent(m[1]);
        const entry = entries.find(function(e) { return e.slug === slug; });
        if (entry) { renderArticle(entry); return; }
      }
      renderListView();
    };

    window.addEventListener('hashchange', function() {
      if (entries.length > 0) applyHashFromUrl();
    });

    if (articleCloseEl) {
      articleCloseEl.addEventListener('click', function() {
        if (location.hash) {
          history.replaceState(null, '', location.pathname + location.search);
        }
        renderListView();
      });
    }

    const concealPrivate = function() {
      gate.classList.remove('is-unlocked');
      if (gateForm) gateForm.hidden = false;
      if (unlockedBar) unlockedBar.hidden = true;
      if (gateInput) gateInput.value = '';
      sessionStorage.removeItem(gateStorageKey);
      sessionStorage.removeItem(tokenStorageKey);
      if (listEl) { listEl.hidden = true; listEl.innerHTML = ''; }
      showStatus('');
      renderListView();
    };

    // base64 -> UTF-8 文本（GitHub 返回的 base64 含换行，需去除）
    const decodeBase64Utf8 = function(b64) {
      const bin = atob(String(b64).replace(/\s+/g, ''));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder('utf-8').decode(bytes);
    };

    // 兜底：浏览器缓存 / 扩展 / 代理可能改写 Accept 头，导致 Contents API 返回 JSON 而非 raw 文本，
    // 此时从 JSON 的 content（base64）字段解码原文；content 为空（大文件）时退回 git blob 接口
    const extractRawFromJson = async function(jsonText, authHeaders) {
      let data;
      try { data = JSON.parse(jsonText); } catch (err) { return jsonText; }
      if (!data || typeof data !== 'object') return jsonText;
      if (typeof data.content === 'string' && data.content.replace(/\s+/g, '')) {
        return decodeBase64Utf8(data.content);
      }
      if (data.git_url) {
        try {
          const br = await fetch(data.git_url, { headers: authHeaders, cache: 'no-store' });
          if (br.ok) {
            const blob = await br.json();
            if (blob && typeof blob.content === 'string' && blob.content) {
              return decodeBase64Utf8(blob.content);
            }
          }
        } catch (err) { /* 保持原文本 */ }
      }
      return jsonText;
    };

    // 拉取私有仓库文章目录并渲染卡片
    const loadPrivatePosts = async function(token) {
      if (!listEl) return;
      showStatus('私有文章加载中…');
      listEl.hidden = true;
      listEl.innerHTML = '';
      entries.length = 0;
      renderListView();
      try {
        const headers = {
          'Authorization': 'token ' + token,
          'Accept': 'application/vnd.github+json'
        };
        const res = await fetch(
          'https://api.github.com/repos/' + PRIV_OWNER + '/' + PRIV_REPO +
          '/contents/' + PRIV_DIR + '?ref=' + PRIV_BRANCH,
          { headers: headers, cache: 'no-store' }
        );
        if (res.status === 404) {
          showStatus('私有仓库不存在或该 Token 无权访问，请重新解锁。', true);
          return;
        }
        if (res.status === 401) {
          showStatus('GitHub Token 已失效，请重新解锁。', true);
          return;
        }
        if (!res.ok) {
          showStatus('私有文章加载失败（' + res.status + '），请稍后重试。', true);
          return;
        }
        const files = (await res.json())
          .filter(function(item) { return item.type === 'file' && /\.md$/.test(item.name); })
          .sort(function(a, b) { return a.name < b.name ? 1 : -1; });
        if (files.length === 0) {
          showStatus('暂无私有文章。');
          return;
        }
        for (const file of files) {
          try {
            const fr = await fetch(
              'https://api.github.com/repos/' + PRIV_OWNER + '/' + PRIV_REPO +
              '/contents/' + file.path + '?ref=' + PRIV_BRANCH,
              {
                headers: Object.assign({}, headers, { 'Accept': 'application/vnd.github.raw' }),
                cache: 'no-store'
              }
            );
            if (!fr.ok) continue;
            let text = await fr.text();
            // 部分浏览器环境会拿到 JSON 响应而非 raw 文本，解析出真实正文
            if (text.trimStart().charAt(0) === '{') {
              text = await extractRawFromJson(text, headers);
            }
            let title = file.name.replace(/\.md$/, '');
            let date = '';
            let excerpt = '';
            let author = '';
            let body = text;
            const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
            if (m) {
              body = m[2];
              m[1].split('\n').forEach(function(line) {
                const idx = line.indexOf(':');
                if (idx === -1) return;
                const key = line.slice(0, idx).trim();
                const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
                if (key === 'title' && val) title = val;
                if (key === 'date') date = val.slice(0, 10);
                if (key === 'excerpt') excerpt = val;
                if (key === 'author') author = val;
              });
            }
            entries.push({
              title: title, date: date, excerpt: excerpt, author: author, body: body,
              slug: file.name.replace(/\.md$/, '')
            });
          } catch (err) { /* 单个文件失败时跳过 */ }
        }
        if (entries.length === 0) {
          showStatus('暂无私有文章。');
          return;
        }
        entries.forEach(function(entry) {
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'post-card is-button';
          card.innerHTML =
            '<span class="post-meta-top"><span class="post-tag">Private</span>' +
            '<span class="post-date">' + (entry.date || '') + '</span></span>';
          const h3 = document.createElement('h3');
          h3.textContent = entry.title;
          card.appendChild(h3);
          const p = document.createElement('p');
          p.className = 'post-excerpt';
          p.textContent = entry.excerpt || '';
          card.appendChild(p);
          card.addEventListener('click', function() {
            location.hash = 'post=' + encodeURIComponent(entry.slug);
          });
          listEl.appendChild(card);
        });
        showStatus('');
        listEl.hidden = false;
        // 支持刷新后通过 #post=<slug> 直达文章
        applyHashFromUrl();
      } catch (err) {
        showStatus('网络错误，无法加载私有文章：' + err.message, true);
      }
    };

    const revealPrivate = function(token) {
      gate.classList.add('is-unlocked');
      if (gateForm) gateForm.hidden = true;
      if (unlockedBar) unlockedBar.hidden = false;
      if (gateError) gateError.hidden = true;
      loadPrivatePosts(token);
    };

    // 刷新页面后恢复解锁态：flag 与 token 同时存在才恢复，否则要求重新输入
    (function restoreUnlock() {
      if (sessionStorage.getItem(gateStorageKey) === '1') {
        const token = sessionStorage.getItem(tokenStorageKey);
        if (token) {
          revealPrivate(token);
        } else {
          sessionStorage.removeItem(gateStorageKey);
        }
      }
    })();

    const showGateError = function(text) {
      if (gateError) {
        gateError.hidden = false;
        gateError.textContent = text;
      }
    };

    if (gateForm && gateInput) {
      gateForm.addEventListener('submit', async function(event) {
        event.preventDefault();
        const value = gateInput.value.trim();
        if (!value) return;

        try {
          const res = await fetch('https://api.github.com/user', {
            headers: {
              'Authorization': 'Bearer ' + value,
              'Accept': 'application/vnd.github+json'
            }
          });
          if (res.ok) {
            const info = await res.json();
            if (info && info.login === OWNER_LOGIN) {
              sessionStorage.setItem(gateStorageKey, '1');
              sessionStorage.setItem(tokenStorageKey, value);
              revealPrivate(value);
              return;
            }
            showGateError('该 GitHub Token 不属于本账号（' + OWNER_LOGIN + '），请重试。');
          } else if (res.status === 401) {
            showGateError('GitHub Token 无效或已过期，请重试。');
          } else {
            showGateError('GitHub 校验失败（' + res.status + '），请稍后重试。');
          }
        } catch (error) {
          showGateError('网络错误，无法连接 GitHub，请重试。');
        }
        gateInput.select();
      });
    }

    if (lockButton) {
      lockButton.addEventListener('click', function() {
        concealPrivate();
      });
    }
  }
});
