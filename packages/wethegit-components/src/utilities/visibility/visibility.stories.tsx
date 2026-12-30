import { expect } from "@storybook/test"

import { visibility } from "./visibility"
import styles from "./visibility.module.scss"

export default {}

export const Test = {
  render: () => <></>,
  play: async () => {
    expect(visibility).toEqual({
      smOnly: styles["sm-only"],
      mdOnly: styles["md-only"],
      mdUp: styles["md-up"],
      lgOnly: styles["lg-only"],
      lgUp: styles["lg-up"],
      xlOnly: styles["xl-only"],
      xlUp: styles["xl-up"],
      xxlUp: styles["xxl-up"],
    })

    // A missing CSS export would otherwise compare equal to undefined.
    for (const className of Object.values(visibility)) {
      expect(className).toEqual(expect.any(String))
      expect(className.length).toBeGreaterThan(0)
    }
  },
}
