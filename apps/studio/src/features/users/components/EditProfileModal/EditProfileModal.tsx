import {
  Button,
  FormControl,
  Input,
  InputGroup,
  InputLeftAddon,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  VStack,
} from "@chakra-ui/react"
import {
  FormErrorMessage,
  FormHelperText,
  FormLabel,
  PhoneNumberInput,
  useToast,
} from "@opengovsg/design-system-react"
import { useAtomValue, useSetAtom } from "jotai"
import { useCallback, useEffect, useState } from "react"
import { Controller } from "react-hook-form"
import { useInterval } from "usehooks-ts"
import { z } from "zod"
import { ResendOtpButton } from "~/components/ResendOtpButton"
import { PHONE_CHANGE_SINGPASS_DISABLED_ERROR_MESSAGE } from "~/constants/customErrorMessage"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import { useMe } from "~/features/me/api"
import { useIsSingpassEnabled } from "~/hooks/useIsSingpassEnabled"
import { OTP_LENGTH, SMS_COOLDOWN_SECONDS } from "~/lib/auth"
import { useZodForm } from "~/lib/form"
import {
  sendPhoneOtpInputSchema,
  toE164Phone,
  updateUserDetailsInputSchema,
} from "~/schemas/user"
import { maskPhoneNumber } from "~/utils/maskPhoneNumber"
import { trpc } from "~/utils/trpc"

import { updateProfileModalOpenAtom } from "../../atoms"

const ONE_SECOND_MS = 1000

// The OTP is only checked when the phone changed, so it is not required here.
// An empty phone is allowed so a user who cannot set one can still save a name.
const editProfileFormSchema = updateUserDetailsInputSchema.extend({
  phone: sendPhoneOtpInputSchema.shape.phone.or(z.literal("")),
  token: z.string(),
})

export const EditProfileModal = () => {
  const toast = useToast(BRIEF_TOAST_SETTINGS)
  const utils = trpc.useUtils()

  const isOpen = useAtomValue(updateProfileModalOpenAtom)
  const setIsOpen = useSetAtom(updateProfileModalOpenAtom)

  const { me, isOnboarded } = useMe()
  const { isSingpassEnabled } = useIsSingpassEnabled()
  // Mirrors the server, which rejects phone updates without Singpass
  const isPhoneLocked = !isSingpassEnabled
  const currentPhone = toE164Phone(me.phone)

  // Prefix of the OTP sent to the phone currently in the field
  const [otpPrefix, setOtpPrefix] = useState<string | null>(null)
  const [resendTimer, setResendTimer] = useState(0)

  useInterval(
    () => setResendTimer((timer) => timer - 1),
    resendTimer > 0 ? ONE_SECOND_MS : null,
  )

  useEffect(() => {
    if (!isOnboarded) {
      setIsOpen(true)
    }
  }, [isOnboarded, setIsOpen])

  const {
    register,
    control,
    reset,
    watch,
    handleSubmit,
    setError,
    resetField,
    formState: { isDirty, errors },
  } = useZodForm({
    schema: editProfileFormSchema,
    defaultValues: {
      name: me.name,
      phone: currentPhone,
      token: "",
    },
    mode: "onChange",
    reValidateMode: "onChange",
  })

  const phone = watch("phone")
  const token = watch("token")
  const isPhoneChanged = phone !== currentPhone

  // Reset form when user data changes
  useEffect(() => {
    reset({
      name: me.name,
      phone: currentPhone,
      token: "",
    })
  }, [me, currentPhone, reset])

  const handleClose = useCallback(() => {
    reset()
    setIsOpen(false)
  }, [reset, setIsOpen])

  // Delivery failures stay in the mutation's own error, not the phone field's,
  // so they never invalidate the number and block a retry
  const sendPhoneOtp = trpc.user.sendPhoneOtp.useMutation({
    onSuccess: ({ otpPrefix }) => {
      setOtpPrefix(otpPrefix)
      setResendTimer(SMS_COOLDOWN_SECONDS)
    },
  })
  const { reset: resetSendPhoneOtp } = sendPhoneOtp

  // An OTP only verifies the number it was sent to
  useEffect(() => {
    setOtpPrefix(null)
    setResendTimer(0)
    resetField("token")
    resetSendPhoneOtp()
  }, [phone, resetField, resetSendPhoneOtp])

  const verifyPhone = trpc.user.verifyPhone.useMutation()
  const updateDetails = trpc.user.updateDetails.useMutation()

  const onSubmit = handleSubmit(async (data) => {
    try {
      if (isPhoneChanged) {
        await verifyPhone.mutateAsync({ phone: data.phone, token: data.token })
      }
    } catch (error) {
      setError("token", {
        message:
          error instanceof Error ? error.message : "Unable to verify OTP",
      })
      return
    }

    try {
      if (data.name !== me.name) {
        await updateDetails.mutateAsync({ name: data.name })
      }
    } catch (error) {
      toast({
        status: "error",
        title: "Failed to update profile",
        description: error instanceof Error ? error.message : undefined,
      })
      return
    }

    void utils.me.get.invalidate()
    // The collaborators table shows phone numbers to core Isomer admins
    void utils.user.list.invalidate()
    toast({
      status: "success",
      title: "Profile updated",
      description: "Your profile has been updated successfully",
    })
    handleClose()
  })

  const isPhoneValid = !errors.phone && !!phone
  const isAwaitingOtp = isPhoneChanged && token.length !== OTP_LENGTH
  const isPhoneMissing = !isPhoneLocked && !phone

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      closeOnEsc={isOnboarded}
      closeOnOverlayClick={isOnboarded}
    >
      <ModalOverlay>
        <ModalContent>
          {isOnboarded ? (
            <>
              <ModalHeader mr="3.5rem">Edit profile</ModalHeader>
              <ModalCloseButton size="lg" />
            </>
          ) : (
            <ModalHeader mr="3.5rem">
              Welcome to Studio! Tell us about yourself.
            </ModalHeader>
          )}
          <ModalBody>
            <VStack gap="1rem" width="100%">
              <FormControl isRequired isInvalid={!!errors.name}>
                <FormLabel description="Used to address you on support channels">
                  Your full name
                </FormLabel>
                <Input
                  noOfLines={1}
                  maxLength={256} // arbitrary limit
                  {...register("name")}
                />
                {errors.name && (
                  <FormErrorMessage>{errors.name.message}</FormErrorMessage>
                )}
              </FormControl>
              <FormControl
                isRequired
                isInvalid={!!errors.phone}
                isDisabled={isPhoneLocked}
              >
                <FormLabel>Your phone number</FormLabel>
                <Controller
                  control={control}
                  name="phone"
                  render={({ field: { onChange, value, ...field } }) => (
                    <PhoneNumberInput
                      allowInternational
                      defaultCountry="SG"
                      value={value}
                      onChange={onChange}
                      {...field}
                    />
                  )}
                />
                {isPhoneLocked && (
                  <FormHelperText>
                    {PHONE_CHANGE_SINGPASS_DISABLED_ERROR_MESSAGE}
                  </FormHelperText>
                )}
                {errors.phone && (
                  <FormErrorMessage>{errors.phone.message}</FormErrorMessage>
                )}
              </FormControl>
              {isPhoneChanged && !otpPrefix && (
                <Button
                  alignSelf="start"
                  variant="outline"
                  size="sm"
                  onClick={() => sendPhoneOtp.mutate({ phone })}
                  isDisabled={!isPhoneValid}
                  isLoading={sendPhoneOtp.isPending}
                >
                  Send OTP
                </Button>
              )}
              {sendPhoneOtp.error && (
                <FormControl isInvalid>
                  <FormErrorMessage>
                    {sendPhoneOtp.error.message}
                  </FormErrorMessage>
                </FormControl>
              )}
              {isPhoneChanged && otpPrefix && (
                <FormControl isRequired isInvalid={!!errors.token}>
                  <FormLabel
                    description={`Enter the OTP sent to ${maskPhoneNumber(phone)}`}
                  >
                    OTP
                  </FormLabel>
                  <Controller
                    control={control}
                    name="token"
                    render={({ field: { onChange, value, ...field } }) => (
                      <InputGroup>
                        <InputLeftAddon>{otpPrefix}-</InputLeftAddon>
                        <Input
                          autoFocus
                          autoComplete="one-time-code"
                          placeholder="ABC123"
                          maxLength={OTP_LENGTH}
                          {...field}
                          value={value}
                          onChange={(e) =>
                            onChange(e.target.value.toUpperCase())
                          }
                        />
                      </InputGroup>
                    )}
                  />
                  {errors.token && (
                    <FormErrorMessage>{errors.token.message}</FormErrorMessage>
                  )}
                  <ResendOtpButton
                    mt="0.5rem"
                    timer={resendTimer}
                    onClick={() => sendPhoneOtp.mutate({ phone })}
                    isDisabled={resendTimer > 0}
                    isLoading={sendPhoneOtp.isPending}
                  />
                </FormControl>
              )}
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button
              variant="solid"
              onClick={onSubmit}
              isDisabled={
                !isDirty ||
                isAwaitingOtp ||
                isPhoneMissing ||
                Object.keys(errors).length > 0
              }
              isLoading={verifyPhone.isPending || updateDetails.isPending}
            >
              Save changes
            </Button>
          </ModalFooter>
        </ModalContent>
      </ModalOverlay>
    </Modal>
  )
}
