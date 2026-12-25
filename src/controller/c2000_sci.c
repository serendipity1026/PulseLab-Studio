/* TI C2000 / C2000Ware DriverLib. Configure SCI-A pins, clock and FIFO
 * at 115200 8N1 in your board project. Call PulseLab_SCI(SCIA_BASE,ms)
 * every 100 ms from the foreground, never from a control ISR.
 * Standalone communications check only. No PWM, no ADC. */
#include "driverlib.h"
#include <stdio.h>
void PulseLab_SCI(uint32_t base, uint32_t ms)
{
    static uint32_t seq;
    char line[72];
    int n=snprintf(line,sizeof line,"PLTEST,C2000,%lu,%lu\r\n",
                   (unsigned long)seq,(unsigned long)ms);
    if(n<=0 || n>=(int)sizeof line)return;
    for(int i=0;i<n;i++)SCI_writeCharBlockingFIFO(base,(uint16_t)line[i]);
    ++seq;
}
