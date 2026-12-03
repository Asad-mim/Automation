
const { test, expect } = require('@playwright/test');

test('Random Online Order - Collection or Delivery', async ({ page }) => {

  // LOGIN DETAILS
  const email = process.env.TEST_EMAIL;
  const password = process.env.TEST_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'Set TEST_EMAIL and TEST_PASSWORD environment variables before running this test.'
    );
  }

  // SELECT ORDER TYPE
  const orderType = 'collection'; // 'collection' or 'delivery'

  // RANDOM SETTINGS
  const minItems = 2;
  const maxItems = 5;
  const minQuantity = 1;
  const maxQuantity = 3;

  // RANDOM NUMBER
  function randomNumber(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // SHUFFLE ARRAY
  function shuffle(array) {
    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {
      const j = randomNumber(0, i);
      [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
  }

  // CLICK VISIBLE ELEMENT
  async function clickVisible(locator, timeout = 20000) {
    await locator.waitFor({
      state: 'visible',
      timeout
    });

    await locator.click();
  }

  // ADD RANDOM FOOD AND VARIANT
  async function addRandomFood(foodButton, foodNumber) {

    console.log(`Selecting food ${foodNumber}`);

    await clickVisible(foodButton);

    // CHECK ADD TO BASKET BUTTON
    const addToBasket = page.getByRole('button', {
      name: /Add to Basket/i
    }).last();

    const popupAppeared = await addToBasket
      .waitFor({
        state: 'visible',
        timeout: 1500
      })
      .then(() => true)
      .catch(() => false);

    if (popupAppeared) {

      console.log('Variant popup detected.');

      // FIND VISIBLE PLUS BUTTONS
      const allPlusButtons = page.getByRole('button', {
        name: '+',
        exact: true
      });

      const visiblePlusButtons = [];

      const buttonCount = await allPlusButtons.count();

      for (let i = 0; i < buttonCount; i++) {
        const button = allPlusButtons.nth(i);

        if (await button.isVisible().catch(() => false)) {
          visiblePlusButtons.push(button);
        }
      }

      if (visiblePlusButtons.length === 0) {
        throw new Error(
          'Variant popup appeared, but no visible plus buttons were found.'
        );
      }

      // RANDOM VARIANT
      const variantIndex = randomNumber(
        0,
        visiblePlusButtons.length - 1
      );

      const selectedVariant = visiblePlusButtons[variantIndex];

      // RANDOM QUANTITY
      const quantity = randomNumber(
        minQuantity,
        maxQuantity
      );

      // INCREASE QUANTITY
      for (let i = 0; i < quantity; i++) {
        await selectedVariant.click();
      }

      console.log(
        `Variant ${variantIndex + 1}, Quantity ${quantity}`
      );

      // ADD TO BASKET
      await clickVisible(addToBasket);

      console.log(`Food ${foodNumber} added to basket.`);

    } else {

      console.log(
        `No variant popup detected for food ${foodNumber}.`
      );

      console.log(
        'Checking whether the food was added directly.'
      );
    }
  }

  // CLOSE LOCATION POPUP
  async function closeLocationPopup() {

    const distanceText = page.getByText(
      /Distance to restaurant/i
    ).first();

    try {

      await distanceText.waitFor({
        state: 'visible',
        timeout: 2000
      });

      const closed = await distanceText.evaluate((element) => {

        let parent = element;

        for (let i = 0; i < 8 && parent; i++) {

          const buttons = [...parent.querySelectorAll('button')];

          if (buttons.length > 0) {

            const parentRect = parent.getBoundingClientRect();

            const closeButton = buttons
              .filter(button => {
                const rect = button.getBoundingClientRect();

                return rect.width > 0 && rect.height > 0;
              })
              .sort((a, b) => {

                const rectA = a.getBoundingClientRect();
                const rectB = b.getBoundingClientRect();

                const scoreA =
                  Math.abs(rectA.top - parentRect.top) +
                  Math.abs(parentRect.right - rectA.right);

                const scoreB =
                  Math.abs(rectB.top - parentRect.top) +
                  Math.abs(parentRect.right - rectB.right);

                return scoreA - scoreB;

              })[0];

            if (closeButton) {
              closeButton.click();
              return true;
            }
          }

          parent = parent.parentElement;
        }

        return false;
      });

      console.log(
        closed
          ? 'Location popup closed.'
          : 'Location popup close button not found.'
      );

    } catch {
      console.log('Location popup not visible.');
    }
  }

  // OPEN WEBSITE
  await page.goto('https://the-71.netlify.app/');

  await clickVisible(
    page.getByRole('button', {
      name: 'Accept all'
    })
  );

  // OPEN MENU
  await clickVisible(
    page.getByRole('button', {
      name: 'Open menu'
    })
  );

  await clickVisible(
    page
      .getByRole('navigation', {
        name: 'Menu navigation'
      })
      .getByRole('link', {
        name: 'Order Online'
      })
  );

  // SELECT COLLECTION OR DELIVERY
  if (orderType === 'collection') {

    const collectionCategory = page.locator(
      '#category1 > .card-body > div:nth-child(7) > .card-container > .action-area > .icon-btn'
    );

    await clickVisible(collectionCategory);

    await clickVisible(
      page.getByRole('button', {
        name: /COLLECTION 30 MIN/
      })
    );

  } else if (orderType === 'delivery') {

    const deliveryCategory = page.locator(
      '#category1 > .card-body > div:nth-child(3) > .card-container > .action-area > .icon-btn'
    );

    await clickVisible(deliveryCategory);

    await clickVisible(
      page.getByRole('button', {
        name: /DELIVERY 60 MIN/
      })
    );

  } else {

    throw new Error(
      'Invalid orderType. Use collection or delivery.'
    );
  }

  console.log(`Order Type: ${orderType}`);

  // FIND FOOD ITEMS
  const foodButtons = page.locator(
    '#category1 > .card-body > div > .card-container > .action-area > .icon-btn'
  );

  const totalFoods = await foodButtons.count();

  if (totalFoods < minItems) {
    throw new Error('Not enough food items found.');
  }

  // RANDOM UNIQUE FOOD SELECTION
  const selectedCount = randomNumber(
    minItems,
    Math.min(maxItems, totalFoods)
  );

  const selectedIndexes = shuffle(
    Array.from(
      { length: totalFoods },
      (_, index) => index
    )
  ).slice(0, selectedCount);

  console.log(`Random food count: ${selectedCount}`);
  console.log(`Selected food indexes: ${selectedIndexes}`);

  // ADD SELECTED FOODS
  for (let i = 0; i < selectedIndexes.length; i++) {

    const foodButton = foodButtons.nth(
      selectedIndexes[i]
    );

    await addRandomFood(
      foodButton,
      i + 1
    );
  }

  // CHECKOUT
  await clickVisible(
    page.getByRole('button', {
      name: /Checkout/
    })
  );

  // ALLERGY SELECTION
  await clickVisible(
    page.getByText('Lupin', {
      exact: true
    })
  );

  await clickVisible(
    page.getByText('Egg', {
      exact: true
    })
  );

  await clickVisible(
    page.getByRole('button', {
      name: 'I Have Allergies, Continue'
    })
  );

  // LOGIN
  await page.getByRole('textbox', {
    name: 'Email / Mobile number'
  }).fill(email);

  await page.getByRole('textbox', {
    name: 'Password'
  }).fill(password);

  await clickVisible(
    page.getByRole('button', {
      name: 'Sign In'
    })
  );

  // CLOSE LOCATION POPUP
  await closeLocationPopup();

  // CASH PAYMENT
  await clickVisible(
    page.getByText('Cash', {
      exact: true
    })
  );

  const cashRadio = page.getByRole('radio', {
    name: 'Cash'
  });

  if (await cashRadio.isVisible().catch(() => false)) {
    await cashRadio.check();
  }

  // PLACE ORDER
  await clickVisible(
    page.getByRole('button', {
      name: 'Order Now'
    })
  );

  // CONFIRM IF REQUIRED
  const amountButton = page.getByRole('button', {
    name: '£5.00',
    exact: true
  });

  if (await amountButton.isVisible().catch(() => false)) {
    await amountButton.click();
  }

  const confirmButton = page.getByRole('button', {
    name: 'Confirm',
    exact: true
  });

  if (await confirmButton.isVisible().catch(() => false)) {
    await confirmButton.click();
  }

  // VERIFY ORDER SUCCESS
  await expect(
    page.getByText('Thank you for your order.', {
      exact: true
    }).first()
  ).toBeVisible({
    timeout: 15000
  });

  console.log('Order completed successfully.');

});
