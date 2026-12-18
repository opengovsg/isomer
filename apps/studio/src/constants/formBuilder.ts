// Rankings are adapted from JSONForms' Material Renderers package
export const JSON_FORMS_RANKING = {
  ArrayControl: 4,
  TagCategoryControl: 5,
  TagCategoryOptionsControl: 5,
  DateFilterStatusLabelsControl: 5,
  DateFilterValuesControl: 4,
  TaggedControl: 4,
  BooleanControl: 2,
  ConstControl: 2,
  HiddenControl: 99999999999, // Always rendered first
  ImageControl: 2,
  IntegerControl: 4,
  EnumControl: 2,
  TextAreaControl: 1,
  ColourPickerControl: 2,
  TextControl: 1,
  // NOTE: has to be higher than `TextControl` and `TextAreaControl`
  ShowWhenSetControl: 2,
  ImageRadioControl: 4,
  HeroBlockImageControl: 4,
  // NOTE: needs to have higher priority than anyof, since the icon field is a
  // union of string literals
  IconPickerControl: 4,
  // NOTE: has to be higher than `TextControl`
  UuidControl: 2,
  WidgetControl: 3,
  ObjectControl: 2,
  // NOTE: needs to have higher priority than ObjectControl
  BoxedGroupControl: 3,
  // NOTE: Needs to have higher priority than anyof
  // as we need to conditionally render this depending
  // on the parent variant
  ChildrenPagesColControl: 4,
  // NOTE: needs to have higher priority than anyof
  ChildrenPagesControl: 4,
  HeroCarouselLayoutControl: 4,
  HeroActionLayoutControl: 4,
  // NOTE: needs to have higher priority than array
  HeroQuickLinksControl: 5,
  // NOTE: needs to have higher priority than anyof
  CollectionVariantControl: 4,
  CollectionSortOrderControl: 4,
  // NOTE: needs to have higher priority than array
  ChildrenPagesOrderingControl: 5,
  // NOTE: needs to have higher priority than array
  NavbarControl: 5,
  // NOTE: needs to have higher priority than array
  LinkArrayControl: 5,
  // NOTE: needs to have higher priority than array
  HeroCarouselSlidesControl: 5,
  // NOTE: needs to have higher priority than array
  SocialMediaControl: 5,
  AllOfControl: 3,
  // NOTE: Needs to be above `AnyOfControl`
  SearchSGControl: 4,
  AnyOfControl: 3,
  OneOfControl: 3,
  CollectionDropdownControl: 3,
  ProseControl: 3,
  LinkControl: 3,
  RefControl: 3,
  GroupLayoutRenderer: 1,
  VerticalLayoutRenderer: 1,
  // NOTE: needs to have higher priority than VerticalLayoutRenderer
  AntiScamDisclaimerBannerLayoutRenderer: 2,
  InfoCardsLayoutRenderer: 2,
  UnionRootControl: 1,
  Catchall: -99999999999,
}

export const PROSE_COMPONENT_NAME = "Text"

export const TEXTAREA_CHARACTERS_PER_ROW = 70
export const TEXTAREA_DEFAULT_ROWS = 3
export const TEXTAREA_MAX_ROWS = 5
