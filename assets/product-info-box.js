
  (function () {
    'use strict';

    var sectionId = '{{ section.id }}';
    var rootId = 'psg-' + sectionId;

    function initProductShowcaseGrid(container) {
      if (!container || container.dataset.psgInitialized === 'true') {
        return;
      }

      container.dataset.psgInitialized = 'true';

      var overlay = container.querySelector('.psg-modal-overlay');
      var modal = overlay ? overlay.querySelector('.psg-modal') : null;
      var closeBtn = container.querySelector('[data-psg-close]');
      var mount = container.querySelector('[data-psg-mount]');

      if (!overlay || !modal || !closeBtn || !mount) {
        return;
      }

      var currentVariants = [];
      var currentOptionCount = 0;

      /* Lightweight check for whether a string is a usable CSS color
         (e.g. "Black", "White", "#2f5fd6"), used only for the color
         option's selected-tab accent border. */
      function isValidColor(value) {
        if (!value) {
          return false;
        }
        var probe = new Option().style;
        probe.color = '';
        probe.color = value;
        return probe.color !== '';
      }

      function formatOrNull(value) {
        return value === '' ? null : value;
      }

      function findMatchingVariant(selectedOptions) {
        if (selectedOptions.indexOf(null) !== -1) {
          return null;
        }

        return currentVariants.find(function (variant) {
          for (var i = 0; i < currentOptionCount; i++) {
            if (variant['option' + (i + 1)] !== selectedOptions[i]) {
              return false;
            }
          }
          return true;
        });
      }

      function closeModal() {
        overlay.hidden = true;
        document.body.style.overflow = '';
        mount.innerHTML = '';
        currentVariants = [];
      }

      function applyColorAccent(tabsWrap, optionName) {
        if (!/color/i.test(optionName)) {
          return;
        }

        tabsWrap.querySelectorAll('[data-psg-tab]').forEach(function (tab) {
          var value = tab.dataset.value;
          tab.style.borderLeftColor = isValidColor(value) ? value : '';
        });
      }

      function updateState(mountEl, selectedOptions) {
        var img = mountEl.querySelector('[data-psg-img]');
        var priceEl = mountEl.querySelector('[data-psg-price]');
        var errorEl = mountEl.querySelector('[data-psg-error]');
        var addBtn = mountEl.querySelector('[data-psg-add]');
        var addLabel = mountEl.querySelector('[data-psg-add-label]');

        var variant = findMatchingVariant(selectedOptions);

        if (variant && variant.image_src) {
          img.src = variant.image_src;
        }

        if (variant) {
          priceEl.textContent = variant.price_formatted;
        }

        /* Refresh tab selected/disabled state + color accents */
        mountEl.querySelectorAll('.psg-option-group').forEach(function (group) {
          var optionIndex = parseInt(group.dataset.optionIndex, 10);
          var tabsWrap = group.querySelector('.psg-option-tabs');

          if (!tabsWrap) {
            return;
          }

          var optionName = group.querySelector('.psg-option-label').textContent;

          tabsWrap.querySelectorAll('[data-psg-tab]').forEach(function (tab) {
            var value = tab.dataset.value;

            tab.classList.toggle('selected', selectedOptions[optionIndex] === value);

            var testOptions = selectedOptions.slice();
            testOptions[optionIndex] = value;

            var possible = currentVariants.some(function (v) {
              for (var i = 0; i < currentOptionCount; i++) {
                if (testOptions[i] === null) {
                  continue;
                }
                if (v['option' + (i + 1)] !== testOptions[i]) {
                  return false;
                }
              }
              return true;
            });

            tab.classList.toggle('disabled', !possible);
          });

          applyColorAccent(tabsWrap, optionName);
        });

        errorEl.hidden = true;

        if (variant && variant.available) {
          addBtn.disabled = false;
          addLabel.textContent = 'Add to cart';
          addBtn.dataset.variantId = variant.id;
        } else if (variant && !variant.available) {
          addBtn.disabled = true;
          addLabel.textContent = 'Sold out';
          delete addBtn.dataset.variantId;
          errorEl.hidden = false;
        } else {
          addBtn.disabled = true;
          addLabel.textContent = 'Add to cart';
          delete addBtn.dataset.variantId;
        }
      }

      function wireUpMount(mountEl) {
        var groups = mountEl.querySelectorAll('.psg-option-group');
        currentOptionCount = groups.length;

        var selectedOptions = [];

        groups.forEach(function (group) {
          var optionIndex = parseInt(group.dataset.optionIndex, 10);
          var selectedTab = group.querySelector('.psg-option-tab.selected');
          var select = group.querySelector('[data-psg-select]');

          if (selectedTab) {
            selectedOptions[optionIndex] = selectedTab.dataset.value;
          } else if (select) {
            selectedOptions[optionIndex] = null;
          } else {
            selectedOptions[optionIndex] = null;
          }
        });

        mountEl.querySelectorAll('[data-psg-tab]').forEach(function (tab) {
          tab.addEventListener('click', function () {
            var optionIndex = parseInt(tab.dataset.optionIndex, 10);
            selectedOptions[optionIndex] = tab.dataset.value;
            updateState(mountEl, selectedOptions);
          });
        });

        mountEl.querySelectorAll('[data-psg-select]').forEach(function (select) {
          var wrap = select.closest('[data-psg-select-wrap]');

          select.addEventListener('change', function () {
            var optionIndex = parseInt(select.dataset.optionIndex, 10);
            selectedOptions[optionIndex] = formatOrNull(select.value);
            updateState(mountEl, selectedOptions);
          });

          /* Flip the dropdown arrow while the select is focused / open */
          select.addEventListener('focus', function () {
            if (wrap) {
              wrap.classList.add('psg-select-open');
            }
          });

          select.addEventListener('blur', function () {
            if (wrap) {
              wrap.classList.remove('psg-select-open');
            }
          });
        });

        var addBtn = mountEl.querySelector('[data-psg-add]');

        addBtn.addEventListener('click', function () {
          var variantId = addBtn.dataset.variantId;
          var addLabel = mountEl.querySelector('[data-psg-add-label]');
          var errorEl = mountEl.querySelector('[data-psg-error]');

          if (!variantId) {
            return;
          }

          addBtn.disabled = true;
          addLabel.textContent = 'Adding...';

          fetch('/cart/add.js', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              id: variantId,
              quantity: 1
            })
          })
            .then(function (response) {
              if (!response.ok) {
                return response.json().then(function (error) {
                  throw error;
                });
              }
              return response.json();
            })
            .then(function () {
              window.location.href = '/cart';
            })
            .catch(function () {
              addLabel.textContent = 'Add to cart';
              addBtn.disabled = false;
              errorEl.textContent = 'Could not add to cart. Please try again.';
              errorEl.hidden = false;
            });
        });

        updateState(mountEl, selectedOptions);
      }

      function openModal(blockId) {
        var template = container.querySelector('[data-psg-template="' + blockId + '"]');

        if (!template) {
          return;
        }

        mount.innerHTML = '';
        mount.appendChild(template.content.cloneNode(true));

        var titleEl = mount.querySelector('[data-psg-title]');
        var variantsScript = mount.querySelector('[data-psg-variants]');

        if (titleEl) {
          titleEl.id = 'psg-modal-title-' + sectionId;
          modal.setAttribute('aria-labelledby', titleEl.id);
        }

        try {
          currentVariants = variantsScript ? JSON.parse(variantsScript.textContent) : [];
        } catch (error) {
          currentVariants = [];
        }

        wireUpMount(mount);

        overlay.hidden = false;
        document.body.style.overflow = 'hidden';
      }

      closeBtn.addEventListener('click', closeModal);

      overlay.addEventListener('click', function (event) {
        if (event.target === overlay) {
          closeModal();
        }
      });

      function keydownHandler(event) {
        if (event.key === 'Escape' && !overlay.hidden) {
          closeModal();
        }
      }

      document.addEventListener('keydown', keydownHandler);

      container.querySelectorAll('.psg-plus-btn').forEach(function (button) {
        button.addEventListener('click', function () {
          openModal(button.dataset.blockId);
        });
      });

      /* Shopify Theme Editor cleanup */
      container._psgCleanup = function () {
        document.removeEventListener('keydown', keydownHandler);
        document.body.style.overflow = '';
      };
    }

    function init() {
      var container = document.getElementById(rootId);

      if (container) {
        initProductShowcaseGrid(container);
      }
    }

    /* Normal page load */
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }

    /* Shopify Theme Editor: section loaded/reloaded */
    document.addEventListener('shopify:section:load', function (event) {
      if (event.detail && event.detail.sectionId === sectionId) {
        var container = document.getElementById(rootId);

        if (container) {
          initProductShowcaseGrid(container);
        }
      }
    });

    /* Shopify Theme Editor: section unloaded */
    document.addEventListener('shopify:section:unload', function (event) {
      if (event.detail && event.detail.sectionId === sectionId) {
        var container = document.getElementById(rootId);

        if (container && typeof container._psgCleanup === 'function') {
          container._psgCleanup();
        }
      }
    });
  })();
