/* STM32F103C8T6 / STM32Cube HAL. Add to a Cube project with USART1 enabled.
 * Default PA9 TX, 115200 8N1. Only use a standalone board without a power stage.
 * Call PulseLab_Poll(&huart1) in the foreground after MX_USART1_UART_Init().
 * Do not call this blocking example from an interrupt or a control loop.
 * No ADC measurements or PWM. PLTEST messages are excluded from twin estimation.
 */
#include "main.h"
#include <stdio.h>
void PulseLab_Poll(UART_HandleTypeDef *uart)
{
    static uint32_t last, seq;
    uint32_t now = HAL_GetTick();
    if ((uint32_t)(now-last) < 100U) return;
    last = now;
    char line[72];
    int n = snprintf(line,sizeof line,"PLTEST,STM32F103C8T6,%lu,%lu\r\n",
                     (unsigned long)seq,(unsigned long)now);
    if (n>0 && (size_t)n < sizeof line &&
        HAL_UART_Transmit(uart,(uint8_t*)line,(uint16_t)n,30U)==HAL_OK) ++seq;
}

/* Optional real telemetry. Use instead of Poll, after sensor validation.
 * Inputs in the UI's order: mV, turns ratio x1000, Hz, millidegrees,
 * mW, mW, mA RMS, duty x1000, milliohms, millidegrees C.
 * Set t_ms from an increasing timebase. Start a new run after rollover.
 * Integer formatting keeps newlib-nano float printf unnecessary.
 */
int PulseLab_Send(UART_HandleTypeDef *uart,uint32_t t_ms,const int32_t milli[11])
{
    char line[208];
    int n=snprintf(line,sizeof line,"%lu.%03lu",(unsigned long)(t_ms/1000U),(unsigned long)(t_ms%1000U));
    if(n<1 || (size_t)n>=sizeof line)return 0;
    for(int i=0;i<11;i++){
        uint32_t a=milli[i]<0?0U-(uint32_t)milli[i]:(uint32_t)milli[i];
        int count=snprintf(line+n,sizeof line-(size_t)n,",%s%lu.%03lu",milli[i]<0?"-":"",
                           (unsigned long)(a/1000U),(unsigned long)(a%1000U));
        if(count<1 || (size_t)count>=sizeof line-(size_t)n)return 0;
        n+=count;
    }
    if((size_t)n+2>sizeof line)return 0;
    line[n++]='\r'; line[n++]='\n';
    return HAL_UART_Transmit(uart,(uint8_t*)line,(uint16_t)n,50U)==HAL_OK;
}
